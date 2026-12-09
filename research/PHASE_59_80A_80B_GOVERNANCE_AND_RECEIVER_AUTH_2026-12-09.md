# P59-003 Phase59.80A + 80B — Governance Reconciliation and Receiver OIDC Authentication

Date: 2026-12-09
Master HEAD observed: 8856bf908f93e265cefd5c739f7f46b3dd995b3c (unchanged)
Candidate base: phase59-79b-fixed-endpoint-preflight
Candidate branch: phase59-80a-80b-receiver-auth-lifecycle

## Phase59.80A — candidate governance and permission reconciliation
- Added deterministic CI guard for P59-003 as sole active P0, P59-001 PAUSED, P59-002 BLOCKED, root/nested queue agreement and mission-state alignment.
- Added explicit compute-worker permission regression: contents:read only, no git push/commit/tag, no App-token minting and no Actions Secrets references.
- Separate constrained publisher remains the only App-token workflow and retains owner gates.
- This is candidate reconciliation only. Master remains unchanged; its legacy write-capable worker is a sequential PR and owner-review blocker. Branch protection/ruleset remains unverified.
- V5 is preserved; the explicit P59-003-first execution override remains in candidate state/queue.

## Phase59.80B — receiver-side OIDC
- Receiver verifies GitHub Actions OIDC JWT signature via the existing static-JWKS verifier; no JWKS network fetch.
- Verified issuer, audience, time, repository/owner IDs, ref, workflow_ref, immutable workflow_sha, event, subject, runner environment, run ID/attempt, commit SHA and JTI.
- Verified claims are bound to workflowIdentity in the request before budget snapshot or durable dispatch.
- Only schedule and workflow_dispatch accepted. Production task scope is P59-003; synthetic IDs require explicit test mode.
- Existing ingress HMAC, bounded body, SwarmRunDO internal HMAC nonce replay guard, idempotent task registration, atomic lease/fencing, checkpoint recovery, deterministic specialist graph and PlatformBudgetDO settlement/readback remain in path.
- Workerd integration tests added for missing OIDC, run identity mismatch and unallowlisted workflow SHA; existing durable lifecycle recovery/settlement tests remain.

## Safety
- Test signing private key remains only in the pre-existing test helper; no production key/secret added.
- Endpoint policy remains NOT_APPROVED and network_enabled=false. No sender activation.
- No production deployment, live OIDC request, provider call, inference, generated-code execution, publishing, KYC, legal acceptance, billing, payment or money movement.
- Spend ₹0; PCNE ₹0; receipts ₹0; other projects read-only.

## Acceptance
Exact-head CI is pending. Passing Workerd tests will prove synthetic receiver authentication and durable lifecycle behavior only, not production deployment, owner-approved JWKS/App installation, physical multi-host operation or 7/30-day soak.

## Next
1. Verify exact-head Workerd and mission-worker/guard CI.
2. Fetch back all report, manifest and control-plane files.
3. Keep PR draft/unmerged pending sequential owner review.
4. Obtain owner-approved GitHub App/JWKS/ruleset/endpoint configuration before one physical shadow run.
