/**
 * TEST ONLY. This private key is synthetic and must never be used outside the
 * isolated Workerd test harness. It is not a GitHub key or production secret.
 */
const TEST_PRIVATE_JWK = {
  "kty":"RSA","use":"sig","alg":"RS256","kid":"p10cr-test-key-1",
  "n":"tZkTC-a-2AidwwFN4Gr8UVvbU_hnC23jEFXLMMvew0oyKixgQX22534QvR-5SWTAK9DHbAIiN_Oyqqv-qJwXO4hxvmI_IauXK83Js3rq7cmBLpsarQLaqR6v-JQYscyG7JHlyZ9wjKkp4TxxWtSkokp3nQPpm4LySG92bvfnYnyEo2SEs0MbCTfPGfSuRJPFl2TfQV2It0St3QkKjsngly5gBQiFvoMiq2RZAgilB1JSC8y-kcgGGp9lyH43t76d6LroqYjhY74XsBChrqtpt8bK0PspyQY1e_ZKx3Nq2NEez8oVaS8H56X8X1gfj0vwsiCxVu34MoJbRxVq4O86Ew",
  "e":"AQAB",
  "d":"AST2zsNkfn4HaHwwnnJuJqEaj7voAlVt8eNohWUzgS2NhWCENsVxCqJrvpVdmI3O_DezmgWla47YmGS_FRbuuoxQky-RUEgBiuAgHkZvBpKXgtCtaVu0Pw6Xc0yTn0M3snP068Fadzh1sBquaDEg3Hj1qgKlTTqVBknViDt9tMwrXQiPFzwsRRjojBpZY9MJ-9byKoLmUm4uK9z57C0L6-txhRSQkZerAiYjsJ6zp7ilrT4i4-FLu4S3PHi3pbg4mhakZtBOvWX8aphegiT4Fg1ScqQuDI-oDLeTGCJ_5_Mvv9RfKfcx5aSTmzRznJtCGb5wy5RoyUUfkqr6bcO7kQ",
  "p":"5AcMxYlzm_viZeZ-_IFDK-dbRIoXqrTJPyTbo_-pZFlQpEh4lwM817OR4qD6fjYcXgDZLY6txfmED1YhIZ71WO-okO30McNFSzVJAYHOCP86FA55-BhZ4y1lDwBmcSP2bfLkruKOPRSSM3rXUM9Tv221FM0wJp2wxvYJBfDflYk",
  "q":"y9_0fjTN8Y7F0zBstf6OFbvbu0jl5J-dJsoPx8gsM71UeRZjhUJBlNgeLz64cPAEHkLasJ1UwctJ-peVa12r79xoMuDzzPE5EYsHaBHqQHmw-boOtn_jHCXjyoY3uFfRlFbus8xzAheWa24TNP1qbWRRPk66fhmGDfACaq0ER7s",
  "dp":"UbvhLREmuluf_AyRqeqfbCZChZ_F-e9RT2vjurYSPqDxEeHUL7T-Ywa_nO88um6k3mEJd5Xz3cmhN2oU-BslMFq_Hivc4tVuihWwdHTVqE3rwHKr72yzE4Ya-jSXg6hzVVfB9pnIiEZOXVuDwDiAeVZWmP0vbDgLvFVGSLXdPpk",
  "dq":"uP-O71rhKfnhPwMpEnhb3BLsj-TVX4EK7GDcsu_MVGLQHVSYmBqIQhVeRobGfQz-36rQoQUTHQtoJPGaD6QfWfeJwelosaaOn4GmBeSDyV_jnKgdo7Mmlas4KdVjCG7_6Xh9AEBceCCJSRDIcwQlqAAozL5J8hUdFNaeishXIvM",
  "qi":"WOo7haKDaKURJjj2o4cLMsHPbsxRHz3XTgf5ZIi5ZgSvZg028ZkGkMG0dpti5-ru4l9A2Hbcd50fVnStkL0utaGjqlabKQtzfHTvmX5qHEzLW_NxT1h1Ouirlgro5SAHXQsbs2YwGdA2u4D1duVYIGR9380M1mR25L_fM9y8NRc"
};
export const TEST_PUBLIC_JWK = {
  kty: "RSA", use: "sig", alg: "RS256", kid: TEST_PRIVATE_JWK.kid,
  n: TEST_PRIVATE_JWK.n, e: TEST_PRIVATE_JWK.e
};
const encoder = new TextEncoder();

function base64url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export async function createGitHubOidcTestToken(options = {}) {
  const repository = options.repository || "fixture-a/repo";
  const owner = options.owner || repository.split("/")[0];
  const ref = options.ref || "refs/heads/master";
  const workflowPath = options.workflowPath || ".github/workflows/mission-autonomous-worker.yml";
  const nowEpoch = options.nowEpoch ?? Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT", kid: TEST_PRIVATE_JWK.kid };
  const claims = {
    iss: "https://token.actions.githubusercontent.com",
    aud: options.audience || "nexus-p10cr-quota-ledger",
    sub: "repo:" + repository + ":ref:" + ref,
    repository,
    repository_id: String(options.repositoryId || "1001"),
    repository_owner: owner,
    repository_owner_id: String(options.ownerId || "2001"),
    ref,
    workflow_ref: options.workflowRef || repository + "/" + workflowPath + "@" + ref,
    workflow: options.workflowName || "Mission Autonomous AI Worker (bounded, fail-closed)",
    event_name: options.eventName || "workflow_dispatch",
    runner_environment: options.runnerEnvironment || "github-hosted",
    run_id: String(options.runId || "9001"),
    run_attempt: String(options.runAttempt || "1"),
    sha: options.sha || "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    workflow_sha: options.workflowSha || "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    iat: nowEpoch,
    nbf: options.nbf ?? nowEpoch,
    exp: options.exp ?? nowEpoch + (options.expiresInSeconds || 300),
    jti: options.jti || "p10cr-test-jti-" + crypto.randomUUID()
  };
  const encodedHeader = base64url(encoder.encode(JSON.stringify(header)));
  const encodedClaims = base64url(encoder.encode(JSON.stringify(claims)));
  const signingInput = encodedHeader + "." + encodedClaims;
  const key = await crypto.subtle.importKey(
    "jwk", TEST_PRIVATE_JWK,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", key, encoder.encode(signingInput)
  );
  return signingInput + "." + base64url(signature);
}
