/**
 * Phase 59.78 — cryptographic GitHub Actions OIDC run attestation.
 *
 * The verifier accepts only RS256 GitHub-issued JWTs and server-pinned claims.
 * Test JWKS injection is available only in the isolated Workerd test harness.
 * Production always fetches the fixed GitHub OIDC JWKS endpoint; no caller URL
 * or caller-supplied key can influence verification.
 */
const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";
const GITHUB_JWKS_URL = "https://token.actions.githubusercontent.com/.well-known/jwks";
const CLOCK_SKEW_SECONDS = 30;
const MAX_TOKEN_AGE_SECONDS = 600;
const MAX_TOKEN_BYTES = 16384;
let productionJwksCache = null;
let productionJwksExpiresAt = 0;

function decodeBase64Url(value, field) {
  if (typeof value !== "string" || value.length < 1 || value.length > MAX_TOKEN_BYTES
    || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new TypeError("OIDC_" + field + "_ENCODING_INVALID");
  }
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function decodeJsonSegment(value, field) {
  const decoded = new TextDecoder().decode(decodeBase64Url(value, field));
  const parsed = JSON.parse(decoded);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError("OIDC_" + field + "_OBJECT_REQUIRED");
  }
  return parsed;
}

function validJwks(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.keys)
    || value.keys.length < 1 || value.keys.length > 32) return false;
  return value.keys.every(key => key && key.kty === "RSA"
    && typeof key.kid === "string" && key.kid.length > 0
    && typeof key.n === "string" && typeof key.e === "string");
}

async function loadJwks(env, fetchImpl = fetch, forceRefresh = false) {
  if (env?.NEXUS_QUOTA_TEST_MODE === "true" && env?.NEXUS_QUOTA_OIDC_TEST_MODE === "true") {
    let parsed;
    try {
      parsed = JSON.parse(env.NEXUS_QUOTA_OIDC_TEST_JWKS_JSON || "null");
    } catch {
      throw new TypeError("OIDC_TEST_JWKS_INVALID_JSON");
    }
    if (!validJwks(parsed)) throw new TypeError("OIDC_TEST_JWKS_INVALID");
    return parsed;
  }

  const now = Math.floor(Date.now() / 1000);
  if (!forceRefresh && productionJwksCache && productionJwksExpiresAt > now) {
    return productionJwksCache;
  }
  const response = await fetchImpl(GITHUB_JWKS_URL, {
    method: "GET",
    redirect: "error",
    headers: { accept: "application/json" }
  });
  if (!response || response.status !== 200) {
    throw new Error("OIDC_GITHUB_JWKS_UNAVAILABLE");
  }
  const contentType = response.headers?.get?.("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error("OIDC_GITHUB_JWKS_CONTENT_TYPE_INVALID");
  }
  const jwks = await response.json();
  if (!validJwks(jwks)) throw new Error("OIDC_GITHUB_JWKS_INVALID");
  productionJwksCache = jwks;
  productionJwksExpiresAt = now + 600;
  return jwks;
}

function audienceMatches(actual, expected) {
  if (typeof actual === "string") return actual === expected;
  return Array.isArray(actual) && actual.includes(expected);
}

function requiredExpected(expected) {
  const fields = [
    "audience", "repository", "repositoryId", "owner", "ownerId",
    "workflowRef", "workflowPath", "ref"
  ];
  return fields.every(field => typeof expected?.[field] === "string"
    && expected[field].length > 0);
}

function validateClaims(claims, expected, nowEpoch) {
  if (claims.iss !== GITHUB_ISSUER) return "OIDC_ISSUER_MISMATCH";
  if (!audienceMatches(claims.aud, expected.audience)) return "OIDC_AUDIENCE_MISMATCH";
  if (claims.repository !== expected.repository) return "OIDC_REPOSITORY_MISMATCH";
  if (String(claims.repository_id) !== expected.repositoryId) return "OIDC_REPOSITORY_ID_MISMATCH";
  if (claims.repository_owner !== expected.owner) return "OIDC_REPOSITORY_OWNER_MISMATCH";
  if (String(claims.repository_owner_id) !== expected.ownerId) return "OIDC_OWNER_ID_MISMATCH";
  if (claims.ref !== expected.ref) return "OIDC_REF_MISMATCH";
  if (claims.sub !== "repo:" + expected.repository + ":ref:" + expected.ref) return "OIDC_SUBJECT_MISMATCH";
  if (claims.workflow_ref !== expected.workflowRef) return "OIDC_WORKFLOW_REF_MISMATCH";
  if (!claims.workflow_ref.endsWith("/" + expected.workflowPath + "@" + expected.ref)) return "OIDC_WORKFLOW_PATH_MISMATCH";
  if (claims.workflow !== undefined && typeof claims.workflow !== "string") return "OIDC_WORKFLOW_CLAIM_INVALID";
  if (typeof claims.event_name !== "string" || !["push", "workflow_dispatch", "schedule"].includes(claims.event_name)) {
    return "OIDC_EVENT_NOT_ALLOWED";
  }
  if (claims.runner_environment !== "github-hosted") return "OIDC_RUNNER_ENVIRONMENT_NOT_ALLOWED";
  if (typeof claims.run_id !== "string" || !/^\d{1,20}$/.test(claims.run_id)) return "OIDC_RUN_ID_INVALID";
  if (typeof claims.run_attempt !== "string" || !/^\d{1,3}$/.test(claims.run_attempt)
    || Number(claims.run_attempt) < 1) return "OIDC_RUN_ATTEMPT_INVALID";
  if (typeof claims.sha !== "string" || !/^[a-f0-9]{40}$/.test(claims.sha)) return "OIDC_COMMIT_SHA_INVALID";
  if (typeof claims.workflow_sha !== "string" || !/^[a-f0-9]{40}$/.test(claims.workflow_sha)) {
    return "OIDC_WORKFLOW_SHA_INVALID";
  }
  if (typeof claims.jti !== "string" || claims.jti.length < 8 || claims.jti.length > 256) {
    return "OIDC_JTI_INVALID";
  }
  for (const field of ["iat", "nbf", "exp"]) {
    if (!Number.isSafeInteger(claims[field])) return "OIDC_" + field.toUpperCase() + "_INVALID";
  }
  if (claims.iat > nowEpoch + CLOCK_SKEW_SECONDS
    || claims.nbf > nowEpoch + CLOCK_SKEW_SECONDS
    || claims.exp <= nowEpoch - CLOCK_SKEW_SECONDS) return "OIDC_TOKEN_TIME_INVALID";
  if (claims.exp <= claims.iat || claims.exp - claims.iat > MAX_TOKEN_AGE_SECONDS
    || nowEpoch - claims.iat > MAX_TOKEN_AGE_SECONDS) return "OIDC_TOKEN_LIFETIME_INVALID";
  return null;
}

export async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyGitHubOidcRunToken(token, expected, options = {}) {
  if (typeof token !== "string" || token.length < 100 || token.length > MAX_TOKEN_BYTES) {
    return { ok: false, status: "WAITING_FOR_OWNER_CONFIGURATION", httpStatus: 503, reason: "GITHUB_OIDC_RUN_TOKEN_REQUIRED" };
  }
  if (!requiredExpected(expected)) {
    return { ok: false, status: "WAITING_FOR_OWNER_CONFIGURATION", httpStatus: 503, reason: "GITHUB_OIDC_EXPECTED_CLAIMS_NOT_PINNED" };
  }

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { ok: false, status: "REJECTED", httpStatus: 401, reason: "OIDC_JWT_COMPACT_FORMAT_INVALID" };
    const header = decodeJsonSegment(parts[0], "HEADER");
    const claims = decodeJsonSegment(parts[1], "PAYLOAD");
    if (header.alg !== "RS256" || header.typ !== "JWT"
      || typeof header.kid !== "string" || header.kid.length < 1 || header.kid.length > 256) {
      return { ok: false, status: "REJECTED", httpStatus: 401, reason: "OIDC_JWT_HEADER_INVALID" };
    }

    const fetchImpl = options.fetchImpl || fetch;
    let jwks = await loadJwks(options.env, fetchImpl, false);
    let jwk = jwks.keys.find(key => key.kid === header.kid && key.alg !== "HS256");
    if (!jwk && !(options.env?.NEXUS_QUOTA_TEST_MODE === "true" && options.env?.NEXUS_QUOTA_OIDC_TEST_MODE === "true")) {
      jwks = await loadJwks(options.env, fetchImpl, true);
      jwk = jwks.keys.find(key => key.kid === header.kid && key.alg !== "HS256");
    }
    if (!jwk || jwk.kty !== "RSA" || (jwk.use && jwk.use !== "sig")
      || (jwk.alg && jwk.alg !== "RS256")) {
      return { ok: false, status: "REJECTED", httpStatus: 401, reason: "OIDC_SIGNING_KEY_NOT_FOUND" };
    }

    const publicJwk = { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true, key_ops: ["verify"] };
    const publicKey = await crypto.subtle.importKey(
      "jwk", publicJwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const signature = decodeBase64Url(parts[2], "SIGNATURE");
    const signedBytes = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const signatureValid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5", publicKey, signature, signedBytes
    );
    if (!signatureValid) return { ok: false, status: "REJECTED", httpStatus: 401, reason: "OIDC_SIGNATURE_INVALID" };

    const nowEpoch = options.nowEpoch ?? Math.floor(Date.now() / 1000);
    const reason = validateClaims(claims, expected, nowEpoch);
    if (reason) return { ok: false, status: "REJECTED", httpStatus: 403, reason };
    return { ok: true, status: "VERIFIED", claims };
  } catch {
    return { ok: false, status: "REJECTED", httpStatus: 401, reason: "OIDC_VERIFICATION_FAILED" };
  }
}
