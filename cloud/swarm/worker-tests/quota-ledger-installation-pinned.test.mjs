import { describe,it,expect } from "vitest";
import { env } from "cloudflare:workers";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "../github-quota-telemetry.mjs";
import { createSignedRequest } from "./quota-auth-test-helper.mjs";
import { createGitHubOidcTestToken } from "./github-oidc-test-helper.mjs";
const SCOPE="github-app-installation:p10cr-test", WINDOW="github-rate-limit-ledger";
const ns=env.PINNED_QUOTA_LEDGER;
const stubFor=(scope=SCOPE,windowId=WINDOW)=>ns.get(ns.idFromName(quotaLedgerObjectName("github",scope,windowId)));
const stub=stubFor();
const repositoryIdentities = {
 "fixture-a/repo":{repositoryId:"1001",owner:"fixture-a",ownerId:"2001"},
 "fixture-b/repo":{repositoryId:"1002",owner:"fixture-b",ownerId:"2002"},
 "fixture-c/repo":{repositoryId:"1003",owner:"fixture-c",ownerId:"2003"},
 "fixture-d/repo":{repositoryId:"1004",owner:"fixture-d",ownerId:"2004"},
 "fixture-e/repo":{repositoryId:"1005",owner:"fixture-e",ownerId:"2005"},
 "fixture-f/repo":{repositoryId:"1006",owner:"fixture-f",ownerId:"2006"}
};
async function withAttestation(action,input,tokenOptions={}) {
 if (action!=="reserve") return input;
 const identity=repositoryIdentities[input.repository];
 if (!identity) throw new Error("test repository identity missing");
 const token=await createGitHubOidcTestToken({
  repository:input.repository,repositoryId:identity.repositoryId,
  owner:identity.owner,ownerId:identity.ownerId,
  runId:input.workflowRunId,...tokenOptions
 });
 return {...input,runAttestationToken:token};
}
async function callRaw(target,action,input,options={}) {
 const req=await createSignedRequest(env,action,input,options);
 const res=await target.fetch(req);
 return {status:res.status,body:await res.json()};
}
async function call(target,action,input) {
 return callRaw(target,action,await withAttestation(action,input));
}
const base=(id,repo="fixture-a/repo",overrides={})=>({provider:"github",credentialScope:SCOPE,windowId:WINDOW,
 controlPlaneProvider:"cloudflare",reservationId:"p59-76-"+id,workerId:"worker-"+id,operation:"core10",
 projectId:"P10CR",repository:repo,workflowRunId:"9001",taskId:"P59-003",...overrides});
describe("P59-003 Phase59.76 pinned installation scope and attribution",()=>{
 it("rejects alternate installation scope and ledger window",async()=>{
  const badScope=base("scope","fixture-a/repo",{credentialScope:"attacker-installation"});
  const a=await call(stubFor("attacker-installation"),"reserve",badScope);
  expect(a.status).toBe(403); expect(a.body.reason).toBe("INSTALLATION_SCOPE_MISMATCH");
  const badWindow=base("window","fixture-a/repo",{windowId:"attacker-window"});
  const b=await call(stubFor(SCOPE,"attacker-window"),"reserve",badWindow);
  expect(b.status).toBe(403); expect(b.body.reason).toBe("LEDGER_WINDOW_MISMATCH");
  const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
  expect(snap.status).toBe(200); expect(snap.body.identity).toBeNull();
 });
 it("binds project, repository, workflow run and task attribution to caller policy",async()=>{
  const p=await call(stub,"reserve",base("wrong-project","fixture-a/repo",{projectId:"ZCIRA"}));
  expect(p.status).toBe(403); expect(p.body.reason).toBe("QUOTA_ATTRIBUTION_NOT_AUTHORIZED");
  const r=await call(stub,"reserve",base("wrong-repo","unlisted/repo"));
  expect(r.status).toBe(403); expect(r.body.reason).toBe("QUOTA_ATTRIBUTION_NOT_AUTHORIZED");
  const t=await call(stub,"reserve",base("wrong-task","fixture-a/repo",{taskId:"P59-001"}));
  expect(t.status).toBe(403); expect(t.body.reason).toBe("QUOTA_ATTRIBUTION_NOT_AUTHORIZED");
  const run=await call(stub,"reserve",base("wrong-run","fixture-a/repo",{workflowRunId:"run-9001"}));
  expect(run.status).toBe(403); expect(run.body.reason).toBe("QUOTA_ATTRIBUTION_NOT_AUTHORIZED");
 });
 it("persists project repository run and task on reservations in one installation-wide ledger",async()=>{
  const now=Math.floor(Date.now()/1000), reset=now+3600;
  const telemetry=parseGitHubRateLimitHeaders({headers:{"x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60","x-ratelimit-reset":String(reset),"x-ratelimit-resource":"core"},credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /repos/fixture-a/repo",method:"GET",status:200});
  const seeded=await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry});
  expect(seeded.body.status).toBe("RECORDED");
  const a=base("repo-a","fixture-a/repo",{workflowRunId:"9001"});
  expect((await call(stub,"reserve",a)).body.status).toBe("RESERVED");
  const b=base("repo-b","fixture-b/repo",{workflowRunId:"9002"});
  expect((await call(stub,"reserve",b)).body.status).toBe("RESERVED");
  const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
  expect(snap.body.reservations).toHaveLength(2);
  expect(snap.body.reservations.map(x=>x.repository).sort()).toEqual(["fixture-a/repo","fixture-b/repo"]);
  expect(snap.body.reservations.map(x=>x.workflow_run_id).sort()).toEqual(["9001","9002"]);
  expect(snap.body.reservations.every(x=>x.project_id==="P10CR" && x.task_id==="P59-003")).toBe(true);
 });
 it("shares one pinned installation quota across independent callers, repositories and workflow runs",async()=>{
  const now=Math.floor(Date.now()/1000), reset=now+3600;
  const telemetry=parseGitHubRateLimitHeaders({headers:{"x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60","x-ratelimit-reset":String(reset),"x-ratelimit-resource":"search"},credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /search/repositories",method:"GET",status:200});
  const seeded=await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry});
  expect(seeded.body.status).toBe("RECORDED");
  const primaryInput=base("multi-primary","fixture-a/repo",{workflowRunId:"9101",operation:"search10"});
  expect((await call(stub,"reserve",primaryInput)).body.status).toBe("RESERVED");
  const secondaryInput=await withAttestation("reserve",base("multi-secondary","fixture-b/repo",{workflowRunId:"9102",operation:"search10"}));
  const invokeSecondary=()=>env.PINNED_SECONDARY_CALLER.fetch(new Request(
   "https://pinned-secondary/reserve",
   {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"reserve",input:secondaryInput})}
  ));
  const secondResponse=await invokeSecondary();
  expect(secondResponse.status).toBe(200);
  expect((await secondResponse.json()).status).toBe("RESERVED");
  const replayResponse=await invokeSecondary();
  expect((await replayResponse.json()).status).toBe("DUPLICATE_RESERVATION");
  const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
  const ids=["p59-76-multi-primary","p59-76-multi-secondary"];
  const rows=snap.body.reservations.filter(x=>ids.includes(x.reservation_id));
  expect(rows).toHaveLength(2);
  expect(rows.map(x=>x.repository).sort()).toEqual(["fixture-a/repo","fixture-b/repo"]);
  expect(rows.map(x=>x.workflow_run_id).sort()).toEqual(["9101","9102"]);
  expect(rows.every(x=>x.project_id==="P10CR" && x.task_id==="P59-003")).toBe(true);
  const counter=snap.body.buckets.find(x=>x.bucket_id==="search" && x.provider_window_id===telemetry.window_id);
  expect(counter.reserved_units).toBe(20);
 });
  it("enforces project fair-share caps and a protected installation reserve atomically",async()=>{
    const now=Math.floor(Date.now()/1000), reset=now+7200;
    const graphqlTelemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"graphql"
    },credentialScope:SCOPE,observedAtEpoch:now,endpoint:"POST /graphql",method:"POST",status:200});
    const integrationTelemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"integration_manifest"
    },credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /integrations",method:"GET",status:200});
    expect((await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry:graphqlTelemetry})).body.status).toBe("RECORDED");
    expect((await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry:integrationTelemetry})).body.status).toBe("RECORDED");

    const callAs=async(callerId,secret,action,input)=>{
      const prepared=await withAttestation(action,input);
      const request=await createSignedRequest(env,action,prepared,{callerId,secret});
      const response=await stub.fetch(request);
      return {status:response.status,body:await response.json()};
    };
    const p10=base("fair-p10","fixture-e/repo",{projectId:"P10CR-CAP-TEST",workflowRunId:"9201",taskId:"P59-003",operation:"graphql10"});
    const p10Reserved=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","reserve",p10);
    expect(p10Reserved.body.status,JSON.stringify(p10Reserved.body)).toBe("RESERVED");
    const p10Over=base("fair-p10-over","fixture-e/repo",{projectId:"P10CR-CAP-TEST",workflowRunId:"9201",taskId:"P59-003",operation:"graphql3"});
    const p10Denied=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","reserve",p10Over);
    expect(p10Denied.body.status).toBe("WAITING_FOR_QUOTA");
    expect(p10Denied.body.reason).toBe("PROJECT_FAIR_SHARE_CAP");

    const other=base("fair-other","fixture-c/repo",{projectId:"SYNTHETIC-READONLY",workflowRunId:"9202",taskId:"TEST-ONLY",operation:"graphql10"});
    const otherReserved=await callAs("synthetic-project-b","synthetic-project-b-secret-0123456789abcdef","reserve",other);
    expect(otherReserved.body.status).toBe("RESERVED");

    const overflow=base("fair-overflow","fixture-d/repo",{projectId:"SYNTHETIC-OVERFLOW",workflowRunId:"9203",taskId:"TEST-ONLY",operation:"graphql1"});
    const overflowDenied=await callAs("synthetic-project-c","synthetic-project-c-secret-0123456789abcdef","reserve",overflow);
    expect(overflowDenied.body.status).toBe("WAITING_FOR_QUOTA");
    expect(overflowDenied.body.reason).toBe("provider capacity or protected local reserve exhausted");

    const concurrentInputs=Array.from({length:10},(_,i)=>base("fair-concurrent-"+i,"fixture-f/repo",{
      projectId:"SYNTHETIC-CONCURRENT",workflowRunId:String(9300+i),taskId:"TEST-ONLY",operation:"integration1"
    }));
    const concurrentResults=await Promise.all(concurrentInputs.map(input=>
      callAs("synthetic-concurrent","synthetic-concurrent-secret-0123456789abcdef","reserve",input)
    ));
    expect(concurrentResults.filter(x=>x.body.status==="RESERVED")).toHaveLength(3);
    expect(concurrentResults.filter(x=>x.body.reason==="PROJECT_FAIR_SHARE_CAP")).toHaveLength(7);

    const settled=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","settle",{
      ...p10,actualByBucket:{graphql:10}
    });
    expect(settled.body.status).toBe("SETTLED");
    const settledReplay=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","settle",{
      ...p10,actualByBucket:{graphql:10}
    });
    expect(settledReplay.body.status).toBe("SETTLEMENT_ALREADY_APPLIED");
    const uncertain=await callAs("synthetic-project-b","synthetic-project-b-secret-0123456789abcdef","markUncertain",other);
    expect(uncertain.body.status).toBe("UNCERTAIN_BUDGET_RETAINED");

    const p10Snapshot=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","snapshot",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW
    });
    expect(p10Snapshot.body.projectBucketCounters.find(x=>x.bucket_id==="graphql" && x.provider_window_id===graphqlTelemetry.window_id)).toMatchObject({
      project_id:"P10CR-CAP-TEST",reserved_units:0,committed_units:10,uncertain_units:0
    });
    const otherSnapshot=await callAs("synthetic-project-b","synthetic-project-b-secret-0123456789abcdef","snapshot",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW
    });
    expect(otherSnapshot.body.projectBucketCounters.find(x=>x.bucket_id==="graphql" && x.provider_window_id===graphqlTelemetry.window_id)).toMatchObject({
      project_id:"SYNTHETIC-READONLY",reserved_units:0,committed_units:0,uncertain_units:10
    });
    const globalSnapshot=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    const globalGraphql=globalSnapshot.body.buckets.find(x=>x.bucket_id==="graphql" && x.provider_window_id===graphqlTelemetry.window_id);
    expect(globalGraphql.global_protected_reserve_units).toBe(10);
    expect(globalGraphql.reserved_units).toBe(0);
    expect(globalGraphql.committed_units).toBe(10);
    expect(globalGraphql.uncertain_units).toBe(10);
    const concurrentSnapshot=await callAs("synthetic-concurrent","synthetic-concurrent-secret-0123456789abcdef","snapshot",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW
    });
    expect(concurrentSnapshot.body.projectBucketCounters.find(x=>x.bucket_id==="integration_manifest" && x.provider_window_id===integrationTelemetry.window_id)).toMatchObject({
      project_id:"SYNTHETIC-CONCURRENT",reserved_units:3,committed_units:0,uncertain_units:0
    });
  });


  it("requires a signed GitHub OIDC run token and rejects forged or cross-run attribution",async()=>{
    const missing=await callRaw(stub,"reserve",base("oidc-missing"));
    expect(missing.status).toBe(503);
    expect(missing.body.reason).toBe("GITHUB_OIDC_RUN_TOKEN_REQUIRED");

    const wrongRunInput=base("oidc-wrong-run");
    const wrongRun=await withAttestation("reserve",wrongRunInput,{runId:"999999"});
    const wrongRunResult=await callRaw(stub,"reserve",wrongRun);
    expect(wrongRunResult.status).toBe(403);
    expect(wrongRunResult.body.reason).toBe("OIDC_RUN_ID_MISMATCH");

    const crossRepoInput=base("oidc-cross-repo","fixture-b/repo");
    const crossRepoToken=await createGitHubOidcTestToken({
      repository:"fixture-a/repo",repositoryId:"1001",owner:"fixture-a",ownerId:"2001",runId:"9001"
    });
    const crossRepoResult=await callRaw(stub,"reserve",{...crossRepoInput,runAttestationToken:crossRepoToken});
    expect(crossRepoResult.status).toBe(403);
    expect(crossRepoResult.body.reason).toBe("OIDC_REPOSITORY_MISMATCH");

    const forgedInput=base("oidc-forged");
    const valid=await withAttestation("reserve",forgedInput);
    const altered=valid.runAttestationToken.slice(0,-1)+(valid.runAttestationToken.endsWith("A")?"B":"A");
    const forged=await callRaw(stub,"reserve",{...valid,runAttestationToken:altered});
    expect(forged.status).toBe(401);
    expect(forged.body.reason).toBe("OIDC_SIGNATURE_INVALID");
  });

  it("persists verified run metadata without persisting the raw OIDC token",async()=>{
    const now=Math.floor(Date.now()/1000),reset=now+3600;
    const telemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"core"
    },credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /repos/fixture-a/repo",method:"GET",status:200});
    await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry});
    const input=base("oidc-persist","fixture-a/repo",{workflowRunId:"9401",operation:"core1"});
    const reserved=await call(stub,"reserve",input);
    expect(reserved.body.status).toBe("RESERVED");
    const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    const row=snap.body.reservations.find(x=>x.reservation_id==="p59-76-oidc-persist");
    expect(row).toMatchObject({
      workflow_run_id:"9401",workflow_run_attempt:"1",
      run_sha:"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      workflow_sha:"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      workflow_ref:"fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"
    });
    expect(row.attestation_jti_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(row.attestation_issued_at_epoch).toBeGreaterThan(0);
    expect(row.attestation_expires_at_epoch).toBeGreaterThan(row.attestation_issued_at_epoch);
    expect(row.runAttestationToken).toBeUndefined();
    expect(snap.body.projectCounterMigrations.map(x=>x.version)).toEqual(expect.arrayContaining(["v1","v2"]));
  });

  it("moves expired leases from reserved to uncertain atomically and rejects late settlement",async()=>{
    const now=Math.floor(Date.now()/1000),reset=now+3600;
    const telemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"core"
    },credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /repos/fixture-a/repo",method:"GET",status:200});
    await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry,testNowEpoch:now});
    const reservation=base("stale-lease","fixture-a/repo",{workflowRunId:"9501",testNowEpoch:now});
    expect((await call(stub,"reserve",reservation)).body.status).toBe("RESERVED");
    const sweep=await call(stub,"expireReservations",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,testNowEpoch:now+31});
    expect(sweep.body.status).toBe("EXPIRY_SWEEP_COMPLETE");
    expect(sweep.body.expiredCount).toBeGreaterThanOrEqual(1);
    const snapshot=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    const row=snapshot.body.reservations.find(x=>x.reservation_id==="p59-76-stale-lease");
    expect(row.status).toBe("UNCERTAIN_BUDGET_RETAINED");
    const counter=snapshot.body.projectBucketCounters.find(x=>x.project_id==="P10CR" && x.bucket_id==="core" && x.provider_window_id===telemetry.window_id);
    expect(counter).toMatchObject({reserved_units:0,uncertain_units:10});
    const late=await call(stub,"settle",{...reservation,actualByBucket:{core:10},testNowEpoch:now+32});
    expect(late.status).toBe(400);
  });

  it("reconciles uncertain project counters only from linked authoritative response evidence",async()=>{
    const now=Math.floor(Date.now()/1000),reset=now+3600;
    const initial=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"graphql"
    },credentialScope:SCOPE,observedAtEpoch:now,endpoint:"POST /graphql",method:"POST",status:200});
    await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry:initial});
    const reservation=base("uncertain-reconcile","fixture-a/repo",{workflowRunId:"9601",operation:"graphql10"});
    expect((await call(stub,"reserve",reservation)).body.status).toBe("RESERVED");
    const linked=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"30","x-ratelimit-used":"70",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"graphql"
    },credentialScope:SCOPE,observedAtEpoch:now+1,endpoint:"POST /graphql",method:"POST",status:200});
    const recorded=await call(stub,"recordTelemetry",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW,
      reservationId:"p59-76-uncertain-reconcile",telemetry:linked
    });
    expect(recorded.body.status).toBe("RECORDED");
    expect((await call(stub,"markUncertain",reservation)).body.status).toBe("UNCERTAIN_BUDGET_RETAINED");
    const reconciled=await call(stub,"reconcileUncertain",reservation);
    expect(reconciled.body.status).toBe("RECONCILED_TELEMETRY_LINKED");
    const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    const counter=snap.body.projectBucketCounters.find(x=>x.project_id==="P10CR" && x.bucket_id==="graphql" && x.provider_window_id===initial.window_id);
    expect(counter).toMatchObject({reserved_units:0,uncertain_units:0,committed_units:10});
    expect(snap.body.reconciliationAudit.some(x=>x.reservation_id==="p59-76-uncertain-reconcile")).toBe(true);
  });

  it("expires only old, reset, fully resolved project counters and keeps audit history",async()=>{
    const now=Math.floor(Date.now()/1000);
    const oldNow=now-31*86400;
    const reset=oldNow+3600;
    const telemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"integration_manifest"
    },credentialScope:SCOPE,observedAtEpoch:oldNow,endpoint:"GET /integrations",method:"GET",status:200});
    await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry,testNowEpoch:oldNow});
    const reservation=base("old-settled","fixture-a/repo",{
      workflowRunId:"9701",operation:"integration1",testNowEpoch:oldNow
    });
    expect((await call(stub,"reserve",reservation)).body.status).toBe("RESERVED");
    expect((await call(stub,"settle",{...reservation,actualByBucket:{integration_manifest:1},testNowEpoch:oldNow+1})).body.status).toBe("SETTLED");
    const before=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    expect(before.body.projectBucketCounters.some(x=>x.project_id==="P10CR" && x.bucket_id==="integration_manifest" && x.provider_window_id===telemetry.window_id)).toBe(true);
    const sweep=await call(stub,"expireReservations",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW,
      testNowEpoch:oldNow+3600+31*86400
    });
    expect(sweep.body.expiredProjectCounterCount).toBeGreaterThanOrEqual(1);
    const after=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    expect(after.body.projectBucketCounters.some(x=>x.project_id==="P10CR" && x.bucket_id==="integration_manifest" && x.provider_window_id===telemetry.window_id)).toBe(false);
    expect(after.body.projectCounterExpiryAudit.some(x=>x.project_id==="P10CR" && x.bucket_id==="integration_manifest" && x.provider_window_id===telemetry.window_id && x.committed_units===1)).toBe(true);
  });



  it("never expires unresolved uncertain quota even after the retention horizon",async()=>{
    const now=Math.floor(Date.now()/1000);
    const oldNow=now-31*86400;
    const reset=oldNow+3600;
    const telemetry=parseGitHubRateLimitHeaders({headers:{
      "x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
      "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"search"
    },credentialScope:SCOPE,observedAtEpoch:oldNow,endpoint:"GET /search/repositories",method:"GET",status:200});
    await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry,testNowEpoch:oldNow});
    const reservation=base("old-expired-uncertain","fixture-a/repo",{
      workflowRunId:"9751",operation:"search1",testNowEpoch:oldNow
    });
    expect((await call(stub,"reserve",reservation)).body.status).toBe("RESERVED");
    const sweep=await call(stub,"expireReservations",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW,
      testNowEpoch:oldNow+3600+31*86400
    });
    expect(sweep.body.expiredCount).toBeGreaterThanOrEqual(1);
    const snapshot=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
    const counter=snapshot.body.projectBucketCounters.find(x=>x.project_id==="P10CR" && x.bucket_id==="search" && x.provider_window_id===telemetry.window_id);
    expect(counter).toMatchObject({reserved_units:0,uncertain_units:1});
    expect(snapshot.body.projectCounterExpiryAudit.some(x=>x.project_id==="P10CR" && x.bucket_id==="search" && x.provider_window_id===telemetry.window_id)).toBe(false);
  });


});
