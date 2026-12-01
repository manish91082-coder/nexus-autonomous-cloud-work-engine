import { describe,it,expect } from "vitest";
import { env } from "cloudflare:workers";
import { verifyGitHubOidcRunToken } from "../github-oidc-attestation.mjs";
import { createGitHubOidcTestToken } from "./github-oidc-test-helper.mjs";

const repository="fixture-a/repo";
const expected={
  audience:"nexus-p10cr-quota-ledger",
  repository,
  repositoryId:"1001",
  owner:"fixture-a",
  ownerId:"2001",
  workflowRef:repository+"/.github/workflows/mission-autonomous-worker.yml@refs/heads/master",
  workflowPath:".github/workflows/mission-autonomous-worker.yml",
  ref:"refs/heads/master"
};

describe("P59-003 Phase59.78 GitHub OIDC cryptographic run attestation",()=>{
  it("verifies RS256 signature and immutable repository/workflow/run claims",async()=>{
    const token=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",runId:"9801"});
    const result=await verifyGitHubOidcRunToken(token,expected,{env});
    expect(result).toMatchObject({ok:true,status:"VERIFIED"});
    expect(result.claims).toMatchObject({repository,repository_id:"1001",repository_owner_id:"2001",run_id:"9801",run_attempt:"1",ref:"refs/heads/master"});
  });

  it("rejects an altered signature",async()=>{
    const token=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001"});
    const altered=token.slice(0,-1)+(token.endsWith("A")?"B":"A");
    const result=await verifyGitHubOidcRunToken(altered,expected,{env});
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("OIDC_SIGNATURE_INVALID");
  });

  it("rejects audience, repository ID, owner ID and workflow-ref substitution",async()=>{
    const audience=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",audience:"other-audience"});
    expect((await verifyGitHubOidcRunToken(audience,expected,{env})).reason).toBe("OIDC_AUDIENCE_MISMATCH");
    const repoId=await createGitHubOidcTestToken({repository,repositoryId:"9999",owner:"fixture-a",ownerId:"2001"});
    expect((await verifyGitHubOidcRunToken(repoId,expected,{env})).reason).toBe("OIDC_REPOSITORY_ID_MISMATCH");
    const ownerId=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"9999"});
    expect((await verifyGitHubOidcRunToken(ownerId,expected,{env})).reason).toBe("OIDC_OWNER_ID_MISMATCH");
    const wrongWorkflow=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",workflowRef:repository+"/.github/workflows/other.yml@refs/heads/master"});
    expect((await verifyGitHubOidcRunToken(wrongWorkflow,expected,{env})).reason).toBe("OIDC_WORKFLOW_REF_MISMATCH");
  });

  it("rejects expired, future and overlong tokens",async()=>{
    const expired=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",nowEpoch:1000,exp:1001});
    expect((await verifyGitHubOidcRunToken(expired,expected,{env,nowEpoch:2000})).reason).toBe("OIDC_TOKEN_TIME_INVALID");
    const future=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",nowEpoch:2000,nbf:2000});
    expect((await verifyGitHubOidcRunToken(future,expected,{env,nowEpoch:1000})).reason).toBe("OIDC_TOKEN_TIME_INVALID");
    const long=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001",expiresInSeconds:900});
    expect((await verifyGitHubOidcRunToken(long,expected,{env})).reason).toBe("OIDC_TOKEN_LIFETIME_INVALID");
  });

  it("fails closed when the owner has not pinned expected claims",async()=>{
    const token=await createGitHubOidcTestToken({repository,repositoryId:"1001",owner:"fixture-a",ownerId:"2001"});
    const result=await verifyGitHubOidcRunToken(token,{audience:"",repository},{env});
    expect(result.status).toBe("WAITING_FOR_OWNER_CONFIGURATION");
    expect(result.reason).toBe("GITHUB_OIDC_EXPECTED_CLAIMS_NOT_PINNED");
  });
});
