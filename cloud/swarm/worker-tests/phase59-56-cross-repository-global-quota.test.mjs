import { describe, it, expect } from "vitest";
import { env } from "cloudflare:workers";
import { quotaLedgerObjectName } from "../quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "../github-quota-telemetry.mjs";
import { createTestOidcToken, signedCall } from "./quota-auth-test-helper.mjs";

const WINDOW = "phase59-56-test-window";
const RESET_WINDOW = "phase59-56-reset-window";
const INSTALL_SCOPE = "github-app-installation:p10cr-test";
const PROJECT_A = {
  projectId: "P10CR",
  repository: "fixture-a/repo",
  worker: () => env.PHASE_59_56_PROJECT_A
};
const PROJECT_B = {
  projectId: "SYNTHETIC-READONLY",
  repository: "fixture-c/repo",
  worker: () => env.PHASE_59_56_PROJECT_B
};
const OPERATION = "github.rest.repositories.get.v1";
const PROJECT_B_CALLER_SECRET = "p59-56-project-b-test-secret-0123456789abcdef";

function attestedInput(base, token) {
  const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = encoded + "=".repeat((4 - encoded.length % 4) % 4);
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(padded), value => value.charCodeAt(0))));
  return {
    ...base,
    repository: claims.repository,
    workflowRunId: claims.run_id,
    workflowRunAttempt: claims.run_attempt,
    commitSha: claims.sha,
    ref: claims.ref,
    workflowRef: claims.workflow_ref,
    workflowSha: claims.workflow_sha,
    runnerEnvironment: claims.runner_environment
  };
}

function ledgerStub(scope, windowId = WINDOW, namespace = env.PINNED_QUOTA_LEDGER_59_56) {
  const name = quotaLedgerObjectName("github", scope, windowId);
  return namespace.get(namespace.idFromName(name));
}

async function oidcToken(project, runId) {
  return createTestOidcToken(env, {
    repository: project.repository,
    run_id: String(runId),
    sha: "a".repeat(40),
    workflow_sha: "a".repeat(40)
  });
}

async function recordCoreTelemetry(stub, scope, options = {}) {
  const now = Math.floor(Date.now() / 1000);
  const windowId = options.windowId ?? WINDOW;
  const observedAtEpoch = options.observedAtEpoch ?? now;
  const resetAtEpoch = options.resetAtEpoch ?? now + 3600;
  const remaining = options.remaining ?? 100;
  const limit = options.limit ?? 100;
  const telemetry = parseGitHubRateLimitHeaders({
    headers: {
      "x-ratelimit-limit": String(limit),
      "x-ratelimit-remaining": String(remaining),
      "x-ratelimit-used": String(limit - remaining),
      "x-ratelimit-reset": String(resetAtEpoch),
      "x-ratelimit-resource": "core"
    },
    credentialScope: scope,
    observedAtEpoch,
    endpoint: "GET /repos/fixture-a/repo",
    method: "GET",
    status: 200
  });
  const token = await createTestOidcToken(env, {
    repository: "fixture-a/repo",
    run_id: String(options.runId ?? "9700"),
    sha: "a".repeat(40),
    workflow_sha: "a".repeat(40)
  });
  const result = await signedCall(stub, env, "recordTelemetry", {
    provider: "github",
    credentialScope: scope,
    windowId,
    telemetry
  }, { oidcToken: token });
  expect(result.httpStatus, JSON.stringify(result.body)).toBe(200);
  expect(result.body.status).toBe("RECORDED");
  return telemetry;
}

function envelope(project, workflowRunId, taskId) {
  return {
    schemaVersion: "1.0",
    projectId: project.projectId,
    repository: project.repository,
    workflowRunId,
    taskId,
    requestId: "p59-56:" + project.repository.replace("/", ":") + ":" + taskId,
    operation: OPERATION
  };
}

async function invoke(project, value, token) {
  const response = await project.worker().fetch(
    new Request("https://synthetic-shadow.internal/shadow/quota", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-nexus-github-oidc-token": token
      },
      body: JSON.stringify(value)
    })
  );
  return { httpStatus: response.status, body: await response.json(), project, envelope: value };
}

describe("Phase 59.56 synthetic cross-repository installation quota", () => {
  it("shares one installation partition across two repository clients and distinct run envelopes", async () => {
    const stub = ledgerStub(INSTALL_SCOPE, WINDOW, env.PINNED_QUOTA_LEDGER_59_56);
    await recordCoreTelemetry(stub, INSTALL_SCOPE, { resetAtEpoch: 4102444800, windowId: WINDOW });

    // Both callers are separate Worker identities and separate synthetic
    // repository/project envelopes. They share only the pinned installation
    // quota scope and Durable Object namespace. Every OIDC token is test-only;
    // provider responses are injected and external network requests remain zero.
    const attempts = await Promise.all(Array.from({ length: 16 }, async (_, index) => {
      const project = index % 2 === 0 ? PROJECT_A : PROJECT_B;
      const workflowRunId = String(9701 + (index % 4));
      const taskId = "TEST-" + String(index + 1).padStart(2, "0");
      return {
        project,
        envelope: envelope(project, workflowRunId, taskId),
        token: await oidcToken(project, workflowRunId)
      };
    }));
    // Admit one run from each repository first; then burst the remaining 14
    // across four workflow-run identities against the exhausted installation bucket.
    const firstAResult = await invoke(attempts[0].project, attempts[0].envelope, attempts[0].token);
    const firstBResult = await invoke(attempts[1].project, attempts[1].envelope, attempts[1].token);
    const overflowResults = await Promise.all(attempts.slice(2).map(item =>
      invoke(item.project, item.envelope, item.token)
    ));
    const results = [firstAResult, firstBResult, ...overflowResults];
    expect(firstAResult.body.status).toBe("SHADOW_COMPLETED");
    expect(firstBResult.body.status).toBe("SHADOW_COMPLETED");

    const admitted = results.filter(item => item.body.status === "SHADOW_COMPLETED");
    const denied = results.filter(item => item.body.status === "WAITING_FOR_QUOTA");
    expect(new Set(attempts.map(item => item.envelope.repository)).size).toBe(2);
    expect(new Set(attempts.map(item => item.envelope.workflowRunId)).size).toBe(4);
    expect(admitted, JSON.stringify(results.map(item => item.body))).toHaveLength(2);
    expect(denied, JSON.stringify(results.map(item => item.body))).toHaveLength(14);
    expect(admitted.every(item => item.body.settlementStatus === "SETTLED")).toBe(true);
    expect(results.every(item => item.body.externalNetworkRequests === 0)).toBe(true);
    expect(results.every(item => item.body.providerRequestIssued === (item.body.status === "SHADOW_COMPLETED"))).toBe(true);
    expect(results.reduce((sum, item) => sum + item.body.mockProviderCalls, 0)).toBe(2);

    const snapshotInput = {provider: "github", credentialScope: INSTALL_SCOPE, windowId: WINDOW};
    const snapshotA = await signedCall(stub, env, "snapshot", snapshotInput, {
      oidcToken: await oidcToken(PROJECT_A, "9705")
    });
    const snapshotB = await signedCall(stub, env, "snapshot", snapshotInput, {
      callerId: "phase59-56-project-b",
      secret: PROJECT_B_CALLER_SECRET,
      oidcToken: await oidcToken(PROJECT_B, "9708")
    });
    expect(snapshotA.body.identity.credential_scope).toBe(INSTALL_SCOPE);
    expect(snapshotA.body.reservations).toHaveLength(1);
    expect(snapshotB.body.reservations).toHaveLength(1);
    expect(snapshotA.body.projectBucketCounters).toHaveLength(1);
    expect(snapshotB.body.projectBucketCounters).toHaveLength(1);
    expect(snapshotA.body.projectBucketCounters[0].project_id).toBe("P10CR");
    expect(snapshotB.body.projectBucketCounters[0].project_id).toBe("SYNTHETIC-READONLY");
    expect(snapshotA.body.projectBucketCounters[0].committed_units).toBe(1);
    expect(snapshotB.body.projectBucketCounters[0].committed_units).toBe(1);
    expect(snapshotA.body.reservations.every(item => item.status === "SETTLED")).toBe(true);
    expect(snapshotB.body.reservations.every(item => item.status === "SETTLED")).toBe(true);
    const core = snapshotA.body.buckets.find(item => item.bucket_id === "core");
    expect(core.committed_units).toBe(2);
    expect(core.reserved_units).toBe(0);
    expect(core.uncertain_units).toBe(0);
    expect(snapshotA.body.secondaryEndpointPoints).toHaveLength(2);
    expect(snapshotA.body.providerResponseJournal).toHaveLength(2);

    // A retry in a later run uses the same repository/task idempotency key.
    // The new run has its own signed test OIDC token; the provider fixture is
    // suppressed before a second provider request can occur.
    const prior = admitted[0];
    const retryEnvelope = { ...prior.envelope, workflowRunId: "9706" };
    const retryToken = await oidcToken(prior.project, "9706");
    const replay = await invoke(prior.project, retryEnvelope, retryToken);
    expect(replay.body.status).toBe("DUPLICATE_SUPPRESSED");
    expect(replay.body.providerRequestIssued).toBe(false);
    expect(replay.body.mockProviderCalls).toBe(0);
    const afterReplayA = await signedCall(stub, env, "snapshot", {
      provider: "github", credentialScope: INSTALL_SCOPE, windowId: WINDOW
    }, { oidcToken: await oidcToken(PROJECT_A, "9707") });
    const afterReplayB = await signedCall(stub, env, "snapshot", {
      provider: "github", credentialScope: INSTALL_SCOPE, windowId: WINDOW
    }, {
      callerId: "phase59-56-project-b",
      secret: PROJECT_B_CALLER_SECRET,
      oidcToken: await oidcToken(PROJECT_B, "9709")
    });
    expect(afterReplayA.body.reservations).toHaveLength(1);
    expect(afterReplayB.body.reservations).toHaveLength(1);
    expect(afterReplayA.body.providerResponseJournal).toHaveLength(2);
  });

  it("keeps provider reset windows separately accounted under one installation identity", async () => {
    const scope = INSTALL_SCOPE;
    const stub = ledgerStub(scope, RESET_WINDOW, env.PINNED_QUOTA_LEDGER_59_56_RESET);
    const now = Math.floor(Date.now() / 1000);
    const firstResetAtEpoch = now + 5;
    await recordCoreTelemetry(stub, scope, {
      observedAtEpoch: now,
      resetAtEpoch: firstResetAtEpoch,
      remaining: 100,
      runId: "9710",
      windowId: RESET_WINDOW
    });

    const firstInput = {
      provider: "github",
      credentialScope: scope,
      windowId: RESET_WINDOW,
      controlPlaneProvider: "cloudflare",
      reservationId: "p59-56-window-one",
      workerId: "p59-56-window-test",
      operation: "core1",
      projectId: "P10CR",
      repository: PROJECT_A.repository,
      taskId: "P59-003"
    };
    const firstToken = await oidcToken(PROJECT_A, "9711");
    const firstAttestedInput = attestedInput(firstInput, firstToken);
    const first = await signedCall(stub, env, "reserve", firstAttestedInput, { oidcToken: firstToken });
    expect(first.body.status, JSON.stringify(first.body)).toBe("RESERVED");
    const firstSettlement = await signedCall(stub, env, "settle", {
      ...firstAttestedInput,
      actualByBucket: { core: 1 }
    }, { oidcToken: firstToken });
    expect(firstSettlement.body.status).toBe("SETTLED");

    // Model the exact provider reset boundary with a synthetic observation
    // no more than five seconds ahead of the runtime clock. This avoids a
    // wall-clock sleep while preserving the server's future/stale telemetry gates.
    const nextObservedAt = firstResetAtEpoch;
    await recordCoreTelemetry(stub, scope, {
      observedAtEpoch: nextObservedAt,
      resetAtEpoch: nextObservedAt + 3600,
      remaining: 100,
      runId: "9712",
      windowId: RESET_WINDOW
    });
    const secondInput = {
      ...firstInput,
      reservationId: "p59-56-window-two"
    };
    const secondToken = await oidcToken(PROJECT_A, "9713");
    const secondAttestedInput = attestedInput(secondInput, secondToken);
    const second = await signedCall(stub, env, "reserve", secondAttestedInput, { oidcToken: secondToken });
    expect(second.body.status, JSON.stringify(second.body)).toBe("RESERVED");

    const snapshot = await signedCall(stub, env, "snapshot", {
      provider: "github",
      credentialScope: scope,
      windowId: RESET_WINDOW
    }, { oidcToken: await oidcToken(PROJECT_A, "9714") });
    const targetReservations = snapshot.body.reservations.filter(item =>
      ["p59-56-window-one", "p59-56-window-two"].includes(item.reservation_id)
    );
    const windows = new Set(targetReservations.map(item =>
      JSON.parse(item.reserved_by_bucket_json).core.providerWindowId
    ));
    expect(targetReservations).toHaveLength(2);
    expect(windows.size).toBe(2);
    expect(targetReservations.some(item => item.status === "SETTLED")).toBe(true);
    expect(targetReservations.some(item => item.status === "RESERVED")).toBe(true);
  });
});
