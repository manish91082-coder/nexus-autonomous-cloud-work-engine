import { describe,it,expect,vi } from "vitest";
import { readUntrustedGitHubActionsClaims,requestGitHubActionsOidcToken } from "../github-actions-oidc-client.mjs";
function encode(value){const bytes=new TextEncoder().encode(JSON.stringify(value));let binary="";
 for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/=/g,"").replaceAll("+","-").replaceAll("/","_");}
const claims={iss:"https://token.actions.githubusercontent.com",aud:"nexus-p10cr-quota-ledger",
 repository:"fixture-a/repo",repository_id:"1001",repository_owner:"fixture-a",repository_owner_id:"501",
 ref:"refs/heads/master",ref_type:"branch",workflow_ref:"fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master",
 workflow_sha:"a".repeat(40),event_name:"schedule",sub:"repo:fixture-a/repo:ref:refs/heads/master",
 run_id:"9700",run_attempt:"1",sha:"b".repeat(40),runner_environment:"github-hosted",jti:"fixture-jti-12345678"};
describe("P59-003 GitHub Actions OIDC client helpers",()=>{
 it("requests only from the GitHub Actions token endpoint and adds audience",async()=>{
  const fetchImpl=vi.fn(async(url,init)=>{
   const parsed=new URL(url);expect(parsed.hostname).toBe("pipelines.actions.githubusercontent.com");
   expect(parsed.searchParams.get("audience")).toBe("nexus-p10cr-quota-ledger");
   expect(init.method).toBe("GET");expect(init.redirect).toBe("manual");expect(init.cache).toBe("no-store");
   expect(init.headers.authorization).toBe("Bearer runner-token-test-secret-0123456789");
   return Response.json({value:"h.".repeat(80)+"signature"});
  });
  const value=await requestGitHubActionsOidcToken({requestUrl:"https://pipelines.actions.githubusercontent.com/oidc?api-version=2.0",
   requestToken:"runner-token-test-secret-0123456789",audience:"nexus-p10cr-quota-ledger",fetchImpl});
  expect(value).toContain("signature");expect(fetchImpl).toHaveBeenCalledTimes(1);
 });
 it("rejects arbitrary token endpoints and non-success responses",async()=>{
  const fetchImpl=vi.fn();
  await expect(requestGitHubActionsOidcToken({requestUrl:"https://attacker.example/token",
   requestToken:"runner-token-test-secret-0123456789",audience:"nexus-p10cr-quota-ledger",fetchImpl}))
   .rejects.toThrow("OIDC_REQUEST_HOST_NOT_ALLOWED");
  expect(fetchImpl).not.toHaveBeenCalled();
  await expect(requestGitHubActionsOidcToken({requestUrl:"https://pipelines.actions.githubusercontent.com/oidc",
   requestToken:"runner-token-test-secret-0123456789",audience:"nexus-p10cr-quota-ledger",
   fetchImpl:async()=>new Response("denied",{status:403})})).rejects.toThrow("OIDC_TOKEN_REQUEST_FAILED");
 });
 it("decodes routing claims without authenticating their signature",()=>{
  const value=encode({alg:"none"})+"."+encode(claims)+".not-a-valid-signature";
  const decoded=readUntrustedGitHubActionsClaims(value);
  expect(decoded.repository).toBe("fixture-a/repo");expect(decoded.runner_environment).toBe("github-hosted");
  expect(decoded.run_id).toBe("9700");
 });
 it("rejects malformed or incomplete claim payloads",()=>{
  const value=encode({alg:"none"})+"."+encode({repository:"fixture-a/repo"})+".x";
  expect(()=>readUntrustedGitHubActionsClaims(value)).toThrow("OIDC_JWT_CLAIMS_INVALID");
 });
});
