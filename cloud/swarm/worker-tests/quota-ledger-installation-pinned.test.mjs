import { describe,it,expect } from "vitest";
import { env } from "cloudflare:workers";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "../github-quota-telemetry.mjs";
import { createSignedRequest, createTestOidcToken } from "./quota-auth-test-helper.mjs";
const SCOPE="github-app-installation:p10cr-test", WINDOW="github-rate-limit-ledger";
const ns=env.PINNED_QUOTA_LEDGER;
const stubFor=(scope=SCOPE,windowId=WINDOW)=>ns.get(ns.idFromName(quotaLedgerObjectName("github",scope,windowId)));
const stub=stubFor();
function claimsFor(input,overrides={}) {
 const repository=overrides.repository||input.repository||"fixture-a/repo";
 const ref=overrides.ref||input.ref||"refs/heads/master";
 return {repository,run_id:overrides.run_id||(/^\d+$/.test(input.workflowRunId||"")?input.workflowRunId:"9001"),
  run_attempt:overrides.run_attempt||input.workflowRunAttempt||"1",sha:overrides.sha||input.commitSha||"a".repeat(40),
  workflow_sha:overrides.workflow_sha||input.workflowSha||input.commitSha||"a".repeat(40),ref,
  workflow_ref:overrides.workflow_ref||input.workflowRef||repository+"/.github/workflows/mission-autonomous-worker.yml@"+ref,
  runner_environment:overrides.runner_environment||input.runnerEnvironment||"github-hosted",...overrides};
}
async function call(target,action,input,options={}) {
 const oidcToken=options.noOidc?undefined:(options.oidcToken||await createTestOidcToken(env,{...claimsFor(input),...(options.oidcClaims||{})}));
 const req=await createSignedRequest(env,action,input,{...options,oidcToken});
 const res=await target.fetch(req);return {status:res.status,body:await res.json()};
}
const base=(id,repo="fixture-a/repo",overrides={})=>({provider:"github",credentialScope:SCOPE,windowId:WINDOW,
 controlPlaneProvider:"cloudflare",reservationId:"p59-78-"+id,workerId:"worker-"+id,operation:"core10",
 projectId:"P10CR",repository:repo,workflowRunId:"9001",workflowRunAttempt:"1",commitSha:"a".repeat(40),workflowSha:"a".repeat(40),
 ref:"refs/heads/master",workflowRef:repo+"/.github/workflows/mission-autonomous-worker.yml@refs/heads/master",
 taskId:"P59-003",runnerEnvironment:"github-hosted",...overrides});
describe("P59-003 Phase59.78A OIDC-attested pinned installation scope and attribution",()=>{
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
  const r=await call(stub,"reserve",base("wrong-repo","unlisted/repo"),{oidcClaims:{signingRepository:"fixture-a/repo"}});
  expect(r.status).toBe(403); expect(r.body.reason).toBe("OIDC_REPOSITORY_NOT_ALLOWLISTED");
  const t=await call(stub,"reserve",base("wrong-task","fixture-a/repo",{taskId:"P59-001"}));
  expect(t.status).toBe(403); expect(t.body.reason).toBe("QUOTA_ATTRIBUTION_NOT_AUTHORIZED");
  const run=await call(stub,"reserve",base("wrong-run","fixture-a/repo",{workflowRunId:"run-9001"}),{oidcClaims:{run_id:"9001"}});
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
  const secondaryInput=base("multi-secondary","fixture-b/repo",{workflowRunId:"9102",operation:"search10"});
  const secondaryOidc=await createTestOidcToken(env,claimsFor(secondaryInput));
  const invokeSecondary=()=>env.PINNED_SECONDARY_CALLER.fetch(new Request(
   "https://pinned-secondary/reserve",
   {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"reserve",input:secondaryInput,oidcToken:secondaryOidc})}
  ));
  const secondResponse=await invokeSecondary();
  expect(secondResponse.status).toBe(200);
  expect((await secondResponse.json()).status).toBe("RESERVED");
  const replayResponse=await invokeSecondary();
  expect((await replayResponse.json()).status).toBe("DUPLICATE_RESERVATION");
  const snap=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
  const ids=["p59-78-multi-primary","p59-78-multi-secondary"];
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

    const callAs=async(callerId,secret,action,input,oidcClaims={})=>{
      const oidcToken=await createTestOidcToken(env,claimsFor(input,oidcClaims));
      const request=await createSignedRequest(env,action,input,{callerId,secret,oidcToken});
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
    expect(settled.body.status,JSON.stringify(settled.body)).toBe("SETTLED");
    const settledReplay=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","settle",{
      ...p10,actualByBucket:{graphql:10}
    });
    expect(settledReplay.body.status).toBe("SETTLEMENT_ALREADY_APPLIED");
    const uncertain=await callAs("synthetic-project-b","synthetic-project-b-secret-0123456789abcdef","markUncertain",other);
    expect(uncertain.body.status).toBe("UNCERTAIN_BUDGET_RETAINED");

    const p10Snapshot=await callAs("p10cr-cap-test","p10cr-cap-test-secret-0123456789abcdef","snapshot",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW
    },{repository:"fixture-e/repo",run_id:"9201"});
    expect(p10Snapshot.body.projectBucketCounters.find(x=>x.bucket_id==="graphql" && x.provider_window_id===graphqlTelemetry.window_id)).toMatchObject({
      project_id:"P10CR-CAP-TEST",reserved_units:0,committed_units:10,uncertain_units:0
    });
    const otherSnapshot=await callAs("synthetic-project-b","synthetic-project-b-secret-0123456789abcdef","snapshot",{
      provider:"github",credentialScope:SCOPE,windowId:WINDOW
    },{repository:"fixture-c/repo",run_id:"9202"});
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
    },{repository:"fixture-f/repo",run_id:"9300"});
    expect(concurrentSnapshot.body.projectBucketCounters.find(x=>x.bucket_id==="integration_manifest" && x.provider_window_id===integrationTelemetry.window_id)).toMatchObject({
      project_id:"SYNTHETIC-CONCURRENT",reserved_units:3,committed_units:0,uncertain_units:0
    });
  });

 it("requires a signed OIDC token, checks audience and binds the token into HMAC",async()=>{
  const missing=await call(stub,"reserve",base("oidc-missing"),{noOidc:true});
  expect(missing.status).toBe(401);expect(missing.body.reason).toBe("GITHUB_OIDC_TOKEN_REQUIRED");
  const wrongAudience=await call(stub,"reserve",base("oidc-audience"),{oidcClaims:{aud:"wrong-audience"}});
  expect(wrongAudience.status).toBe(401);expect(wrongAudience.body.reason).toBe("OIDC_AUDIENCE_MISMATCH");
  const input=base("oidc-tamper");
  const tokenA=await createTestOidcToken(env,claimsFor(input));
  const tokenB=await createTestOidcToken(env,{...claimsFor(input),jti:"different-jti-12345678"});
  const signed=await createSignedRequest(env,"reserve",input,{oidcToken:tokenA});
  const headers=new Headers(signed.headers);headers.set("x-nexus-github-oidc-token",tokenB);
  const response=await stub.fetch(new Request(signed,{headers}));
  expect(response.status).toBe(401);expect((await response.json()).reason).toBe("SIGNATURE_INVALID");
 });
 it("rejects self-hosted runners even when repository and workflow are allowlisted",async()=>{
  const selfHosted=await call(stub,"reserve",base("self-hosted"),{oidcClaims:{runner_environment:"self-hosted"}});
  expect(selfHosted.status).toBe(403);expect(selfHosted.body.reason).toBe("OIDC_RUNNER_ENVIRONMENT_NOT_ALLOWLISTED");
 });
 it("rejects repository, workflow path, workflow SHA, ref and event claims outside the owner registry",async()=>{
  const wrongRepo=await call(stub,"reserve",base("oidc-repo"),{oidcClaims:{repository_id:"999999"}});
  expect(wrongRepo.status).toBe(403);expect(wrongRepo.body.reason).toBe("OIDC_REPOSITORY_IDENTITY_MISMATCH");
  const wrongWorkflow=await call(stub,"reserve",base("oidc-workflow"),{oidcClaims:{workflow_ref:"fixture-a/repo/.github/workflows/unapproved.yml@refs/heads/master"}});
  expect(wrongWorkflow.status).toBe(403);expect(wrongWorkflow.body.reason).toBe("OIDC_WORKFLOW_NOT_ALLOWLISTED");
  const wrongWorkflowSha=await call(stub,"reserve",base("oidc-workflow-sha"),{oidcClaims:{workflow_sha:"c".repeat(40)}});
  expect(wrongWorkflowSha.status).toBe(403);expect(wrongWorkflowSha.body.reason).toBe("OIDC_WORKFLOW_SHA_NOT_ALLOWLISTED");
  const wrongRef=await call(stub,"reserve",base("oidc-ref"),{oidcClaims:{ref:"refs/heads/feature"}});
  expect(wrongRef.status).toBe(403);expect(wrongRef.body.reason).toBe("OIDC_REF_NOT_ALLOWLISTED");
  const wrongEvent=await call(stub,"reserve",base("oidc-event"),{oidcClaims:{event_name:"pull_request"}});
  expect(wrongEvent.status).toBe(403);expect(wrongEvent.body.reason).toBe("OIDC_EVENT_NOT_ALLOWLISTED");
 });
 it("binds settlement to the exact run attempt, commit SHA and workflow SHA",async()=>{
  const input=base("run-attempt-bound","fixture-a/repo",{workflowRunId:"9401",workflowRunAttempt:"1",commitSha:"b".repeat(40),operation:"codeSearch10"});
  const now=Math.floor(Date.now()/1000),reset=now+10800;
  const telemetry=parseGitHubRateLimitHeaders({headers:{"x-ratelimit-limit":"100","x-ratelimit-remaining":"40","x-ratelimit-used":"60",
   "x-ratelimit-reset":String(reset),"x-ratelimit-resource":"code_search"},credentialScope:SCOPE,observedAtEpoch:now,
   endpoint:"GET /search/code",method:"GET",status:200});
  expect((await call(stub,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry})).body.status).toBe("RECORDED");
  const reserved=await call(stub,"reserve",input);
  expect(reserved.body.status,JSON.stringify(reserved.body)).toBe("RESERVED");
  const persisted=await call(stub,"snapshot",{provider:"github",credentialScope:SCOPE,windowId:WINDOW});
  const persistedRow=persisted.body.reservations.find(x=>x.reservation_id===input.reservationId);
  expect(persistedRow).toMatchObject({
    caller_id:"primary",project_id:"P10CR",repository:"fixture-a/repo",workflow_run_id:"9401",
    workflow_run_attempt:"1",commit_sha:"b".repeat(40),ref:"refs/heads/master",
    workflow_ref:"fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master",
    workflow_sha:"a".repeat(40),runner_environment:"github-hosted",task_id:"P59-003"
  });
  const wrongAttempt=await call(stub,"settle",{...input,actualByBucket:{code_search:10}},{oidcClaims:{run_attempt:"2"}});
  expect(wrongAttempt.status).toBe(403);expect(wrongAttempt.body.reason).toBe("RESERVATION_ATTESTATION_MISMATCH");
  const wrongSha=await call(stub,"settle",{...input,actualByBucket:{code_search:10}},{oidcClaims:{sha:"c".repeat(40)}});
  expect(wrongSha.status).toBe(403);expect(wrongSha.body.reason).toBe("RESERVATION_ATTESTATION_MISMATCH");
  const wrongWorkflowSha=await call(stub,"settle",{...input,actualByBucket:{code_search:10}},{oidcClaims:{workflow_sha:"b".repeat(40)}});
  expect(wrongWorkflowSha.status).toBe(403);expect(wrongWorkflowSha.body.reason).toBe("RESERVATION_ATTESTATION_MISMATCH");
  const settled=await call(stub,"settle",{...input,actualByBucket:{code_search:10}});
  expect(settled.body.status).toBe("SETTLED");
 });

});
