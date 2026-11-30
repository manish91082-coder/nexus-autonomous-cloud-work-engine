import { describe,it,expect } from "vitest";
import { env } from "cloudflare:workers";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "../github-quota-telemetry.mjs";
import { createSignedRequest } from "./quota-auth-test-helper.mjs";
const SCOPE="github-app-installation:p10cr-test", WINDOW="github-rate-limit-ledger";
const ns=env.PINNED_QUOTA_LEDGER;
const stubFor=(scope=SCOPE,windowId=WINDOW)=>ns.get(ns.idFromName(quotaLedgerObjectName("github",scope,windowId)));
const stub=stubFor();
async function call(target,action,input){
 const req=await createSignedRequest(env,action,input); const res=await target.fetch(req); return {status:res.status,body:await res.json()};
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
  const telemetry=parseGitHubRateLimitHeaders({headers:{"x-ratelimit-limit":"100","x-ratelimit-remaining":"30","x-ratelimit-used":"70","x-ratelimit-reset":String(reset),"x-ratelimit-resource":"core"},credentialScope:SCOPE,observedAtEpoch:now,endpoint:"GET /repos/fixture-a/repo",method:"GET",status:200});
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
});
