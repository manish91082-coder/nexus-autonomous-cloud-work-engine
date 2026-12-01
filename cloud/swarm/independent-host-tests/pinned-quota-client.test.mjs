import test from "node:test";
import assert from "node:assert/strict";
import { resolvePinnedQuotaLedgerContext, executeQuotaGuardedGitHubRequest } from "../quota-ledger-client.mjs";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";

function fakeBinding() {
  const names=[];
  return {
    names,
    idFromName(name){names.push(name);return name;},
    get(id){return {fetch:async()=>new Response(JSON.stringify({status:"RESERVED"}),{status:200})};}
  };
}

test("production client refuses a legacy-only QUOTA_LEDGER binding",()=>{
  const legacy=fakeBinding();
  const result=resolvePinnedQuotaLedgerContext({
    NEXUS_QUOTA_STORE_ENABLED:"true",
    QUOTA_LEDGER:legacy,
    NEXUS_QUOTA_INSTALLATION_SCOPE:"github-app-installation:owner",
    NEXUS_QUOTA_LEDGER_WINDOW_ID:"github-rate-limit-ledger"
  });
  assert.equal(result.ok,false);
  assert.equal(result.reason,"PINNED_QUOTA_LEDGER_BINDING_MISSING");
  assert.equal(legacy.names.length,0);
});

test("production client derives one object identity only from server-pinned scope and window",()=>{
  const pinned=fakeBinding();
  const scope="github-app-installation:owner-approved";
  const windowId="github-rate-limit-ledger";
  const result=resolvePinnedQuotaLedgerContext({
    NEXUS_QUOTA_STORE_ENABLED:"true",
    PINNED_QUOTA_LEDGER:pinned,
    QUOTA_LEDGER:fakeBinding(),
    NEXUS_QUOTA_INSTALLATION_SCOPE:scope,
    NEXUS_QUOTA_LEDGER_WINDOW_ID:windowId
  });
  assert.equal(result.ok,true);
  assert.equal(result.objectName,quotaLedgerObjectName("github",scope,windowId));
  assert.equal(result.binding,pinned);
});

test("production client rejects caller scope and window substitution",()=>{
  const pinned=fakeBinding();
  const env={
    NEXUS_QUOTA_STORE_ENABLED:"true",PINNED_QUOTA_LEDGER:pinned,
    NEXUS_QUOTA_INSTALLATION_SCOPE:"github-app-installation:owner-approved",
    NEXUS_QUOTA_LEDGER_WINDOW_ID:"github-rate-limit-ledger"
  };
  assert.equal(resolvePinnedQuotaLedgerContext(env,"github-app-installation:attacker").reason,"INSTALLATION_SCOPE_MISMATCH");
  assert.equal(resolvePinnedQuotaLedgerContext(env,undefined,"attacker-window").reason,"LEDGER_WINDOW_MISMATCH");
  assert.equal(pinned.names.length,0);
});

test("missing OIDC attestation blocks before any provider fetch",async()=>{
  const pinned=fakeBinding();
  const env={
    NEXUS_QUOTA_STORE_ENABLED:"true",PINNED_QUOTA_LEDGER:pinned,
    NEXUS_QUOTA_INSTALLATION_SCOPE:"github-app-installation:owner-approved",
    NEXUS_QUOTA_LEDGER_WINDOW_ID:"github-rate-limit-ledger",
    NEXUS_QUOTA_PROJECT_ID:"P10CR",
    GITHUB_REPOSITORY:"manish91082-coder/nexus-autonomous-cloud-work-engine",
    GITHUB_RUN_ID:"9801",
    NEXUS_QUOTA_TASK_ID:"P59-003"
  };
  let providerCalls=0;
  const result=await executeQuotaGuardedGitHubRequest({
    env,credentialScope:"github-app-installation:owner-approved",
    operation:"github.rest.repositories.get.v1",
    request:new Request("https://api.github.com/repos/manish91082-coder/nexus-autonomous-cloud-work-engine",{method:"GET"}),
    requestId:"pinned-client-no-oidc",workerId:"read-only-worker",
    fetchImpl:async()=>{providerCalls+=1;return new Response("{}",{status:200});}
  });
  assert.equal(result.status,"NOT_SENT");
  assert.equal(result.admission.reason,"GITHUB_OIDC_RUN_ATTESTATION_REQUIRED");
  assert.equal(providerCalls,0);
  assert.equal(pinned.names.length,0);
});
