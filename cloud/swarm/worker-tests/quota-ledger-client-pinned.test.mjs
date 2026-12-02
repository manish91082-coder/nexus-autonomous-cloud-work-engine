import { describe,it,expect,vi } from "vitest";
import { env } from "cloudflare:workers";
import { executeQuotaGuardedGitHubRequest } from "../quota-ledger-client.mjs";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "../github-quota-telemetry.mjs";
import { createSignedRequest, createTestOidcToken } from "./quota-auth-test-helper.mjs";
const SCOPE="github-app-installation:p10cr-test",WINDOW="github-rate-limit-ledger";
const SECRET="primary-test-secret-0123456789abcdef";
const pinnedEnv={PINNED_QUOTA_LEDGER:env.PINNED_QUOTA_LEDGER,NEXUS_QUOTA_STORE_ENABLED:"true",
 NEXUS_GITHUB_OIDC_ENABLED:"true",NEXUS_QUOTA_INSTALLATION_SCOPE:SCOPE,NEXUS_QUOTA_LEDGER_WINDOW_ID:WINDOW,
 NEXUS_QUOTA_PROJECT_ID:"P10CR",NEXUS_QUOTA_CALLER_ID:"primary",NEXUS_QUOTA_CALLER_SECRET:SECRET};
const stub=env.PINNED_QUOTA_LEDGER.get(env.PINNED_QUOTA_LEDGER.idFromName(quotaLedgerObjectName("github",SCOPE,WINDOW)));
function headers(now,id,remaining="79"){return {"x-ratelimit-limit":"100","x-ratelimit-remaining":remaining,
 "x-ratelimit-used":String(100-Number(remaining)),"x-ratelimit-reset":String(now+3600),
 "x-ratelimit-resource":"core","x-github-request-id":id};}
async function seed(token,runId){
 const now=Math.floor(Date.now()/1000);
 const telemetry=parseGitHubRateLimitHeaders({headers:headers(now,"seed-"+runId,"80"),credentialScope:SCOPE,
  observedAtEpoch:now,endpoint:"GET /repos/fixture-a/repo",method:"GET",status:200,requestId:"seed-"+runId});
 const request=await createSignedRequest(env,"recordTelemetry",{provider:"github",credentialScope:SCOPE,windowId:WINDOW,telemetry},
  {callerId:"primary",secret:SECRET,oidcToken:token});
 const response=await stub.fetch(request),body=await response.json();
 expect(response.status,JSON.stringify(body)).toBe(200);expect(body.status).toBe("RECORDED");
}
function makeRequest(){return new Request("https://api.github.com/repos/fixture-a/repo",{method:"GET"});}
function makeToken(runId="9701",overrides={}){return createTestOidcToken(env,{repository:"fixture-a/repo",run_id:runId,
 run_attempt:"1",sha:"a".repeat(40),workflow_sha:"a".repeat(40),...overrides});}
describe("P59-003 Phase59.78B pinned quota client",()=>{
 it("uses only PINNED_QUOTA_LEDGER and refuses the legacy binding fallback",async()=>{
  const fetchImpl=vi.fn(async()=>new Response("{}",{status:200}));
  const legacyOnly={...pinnedEnv,PINNED_QUOTA_LEDGER:undefined,QUOTA_LEDGER:env.PINNED_QUOTA_LEDGER};
  const result=await executeQuotaGuardedGitHubRequest({env:legacyOnly,taskId:"P59-003",githubOidcToken:await makeToken(),
   operation:"github.rest.repositories.get.v1",request:makeRequest(),requestId:"legacy-only",workerId:"client-test",fetchImpl});
  expect(result.status).toBe("NOT_SENT");expect(result.admission.reason).toBe("PINNED_QUOTA_LEDGER_BINDING_MISSING");
  expect(fetchImpl).not.toHaveBeenCalled();
 });
 it("fails closed before provider I/O when OIDC is missing or caller scope is not pinned",async()=>{
  const fetchImpl=vi.fn(async()=>new Response("{}",{status:200}));
  const noToken=await executeQuotaGuardedGitHubRequest({env:pinnedEnv,taskId:"P59-003",
   operation:"github.rest.repositories.get.v1",request:makeRequest(),requestId:"no-token",workerId:"client-test",fetchImpl});
  expect(noToken.status).toBe("NOT_SENT");expect(noToken.admission.reason).toBe("GITHUB_OIDC_TOKEN_REQUIRED");
  const wrongScope=await executeQuotaGuardedGitHubRequest({env:pinnedEnv,credentialScope:"attacker-installation",
   taskId:"P59-003",githubOidcToken:await makeToken(),operation:"github.rest.repositories.get.v1",
   request:makeRequest(),requestId:"wrong-scope",workerId:"client-test",fetchImpl});
  expect(wrongScope.status).toBe("NOT_SENT");expect(wrongScope.admission.reason).toBe("INSTALLATION_SCOPE_MISMATCH");
  expect(fetchImpl).not.toHaveBeenCalled();
 });
 it("reserves, sends one read-only request, records attributed telemetry and settles under the attested run",async()=>{
  const runId="9702",oidcToken=await makeToken(runId);await seed(oidcToken,runId);
  const now=Math.floor(Date.now()/1000);
  const fetchImpl=vi.fn(async()=>new Response(JSON.stringify({id:7}),{status:200,headers:headers(now,"client-response-"+runId)}));
  const result=await executeQuotaGuardedGitHubRequest({env:pinnedEnv,taskId:"P59-003",githubOidcToken:oidcToken,
   operation:"github.rest.repositories.get.v1",request:makeRequest(),requestId:"client-e2e-"+runId,workerId:"client-test",fetchImpl});
  expect(result.status,JSON.stringify(result.admission||result.accounting)).toBe("COMPLETED");
  expect(fetchImpl).toHaveBeenCalledTimes(1);expect(result.settlement.status).toBe("SETTLED");
  expect(await result.response.json()).toMatchObject({id:7});
  const replayFetch=vi.fn(async()=>new Response("{}",{status:200}));
  const replay=await executeQuotaGuardedGitHubRequest({env:pinnedEnv,taskId:"P59-003",githubOidcToken:oidcToken,
   operation:"github.rest.repositories.get.v1",request:makeRequest(),requestId:"client-e2e-"+runId,workerId:"client-test",fetchImpl:replayFetch});
  expect(replay.status).toBe("DUPLICATE_REQUEST_NOT_REPLAYED");expect(replayFetch).not.toHaveBeenCalled();
 });
 it("rejects self-hosted identity before provider I/O",async()=>{
  const fetchImpl=vi.fn(async()=>new Response("{}",{status:200}));
  const result=await executeQuotaGuardedGitHubRequest({env:pinnedEnv,taskId:"P59-003",
   githubOidcToken:await makeToken("9703",{runner_environment:"self-hosted"}),operation:"github.rest.repositories.get.v1",
   request:makeRequest(),requestId:"self-hosted",workerId:"client-test",fetchImpl});
  expect(result.status).toBe("NOT_SENT");expect(result.admission.reason).toBe("GITHUB_HOSTED_RUNNER_REQUIRED");
  expect(fetchImpl).not.toHaveBeenCalled();
 });
});
