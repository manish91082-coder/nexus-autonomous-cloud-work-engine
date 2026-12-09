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
Exact-head CI PASS: Phase59.35 Workerd run 48273495899 on ee229b0fa1e53c06a8ef6c25189036f2a595cd70 completed SUCCESS. Core Workers suite: 90 passed, 2 skipped (92 total); Phase59.80B receiver + durable dispatcher integration: 6/6 passed; Phase59.63 cross-run runtime: 1/1 passed. Mission Worker run 48273495982 on the same head completed SUCCESS; governance guard, compute permission boundary, offline handoff and no-network endpoint preflight all passed. This is synthetic Workerd and CI evidence only, not production deployment, owner-approved JWKS/App installation, physical multi-host operation or 7/30-day soak.

## Failure and correction ledger
- Run 48272421736 failed because two artifact-provenance fixtures had expired fixed dates; fixtures were changed to use a bounded current UTC validity window.
- Runs 48272671142 and 48272769999 failed at Workerd startup because the new OIDC module was not registered in every dispatcher test worker graph; the module was added to the main, budget-integration and Phase59.63 configs.
- Run 48273043332 failed closed because the new stacked PR branch pair was not allowlisted by the offline handoff; only the exact Phase59.80 head/base pair was added. Worker run 48273188552 then passed all governance, preflight and offline-handoff steps.
- Superseded/cancelled workflow runs were not counted as passes.

## Next
1. Fetch back all report, manifest and control-plane files at the final branch head.
2. Keep PR #68 draft/unmerged pending sequential owner review; master is still write-capable and its control-plane sequence is stale.
3. Obtain owner-approved GitHub App/JWKS/ruleset/endpoint configuration before one physical shadow run.
4. After one physical shadow run, independent multi-host tests and 7/30-day soak.
