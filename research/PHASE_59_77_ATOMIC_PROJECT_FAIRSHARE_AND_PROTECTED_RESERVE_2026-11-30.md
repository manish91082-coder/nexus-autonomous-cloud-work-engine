# Phase 59.77 — Atomic Project Fair-Share and Protected Installation Reserve

**Date:** 2026-11-30  
**Mission:** ₹10 Cr Autonomous Revenue Ecosystem  
**Task:** P59-003, sole active P0  
**Canonical repository:** `manish91082-coder/nexus-autonomous-cloud-work-engine`  
**Canonical master HEAD:** `8856bf908f93e265cefd5c739f7f46b3dd995b3c` (unchanged)  
**Candidate branch:** `phase59-77-atomic-project-fairshare`  
**Parent branch:** `phase59-76-installation-scope-attribution`  
**Tested code head:** `8a4937fd0a30556493416e56b921245c17c7cae1`  
**PR:** [#63 — Phase 59.77 atomic project fair-share and protected global reserve](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/pull/63), OPEN / DRAFT / UNMERGED

## 1. Decision

**CANDIDATE IMPLEMENTATION AND EXACT-HEAD WORKERD TESTS PASS; PRODUCTION INTEGRATION REMAINS NO-GO.**

Phase59.77 adds project-level accounting and fair-share enforcement inside the same pinned installation-scope Durable Object that owns the global provider quota. Project and global reservations are updated atomically. A server-defined global protected reserve is deducted before admission. Synthetic cross-project contention, settlement replay and uncertain accounting pass on the exact tested code head.

This does not prove a real GitHub App installation, cryptographically attested workflow identity, production client integration, hosted physical multi-host arbitration, or a production deployment.

## 2. Canonical master and governance baseline

- Master HEAD independently read: `8856bf908f93e265cefd5c739f7f46b3dd995b3c`.
- Master Worker #645 / run [#46348778855](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46348778855) succeeded on exact master SHA. Log: `POLL_OK`, selected P59-003, `WAITING_FOR_OWNER_CONFIGURATION`, zero inference requests.
- Master Guard #447 / run [#46254840018](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46254840018) succeeded on exact master SHA: 111 checks, zero errors.
- Master branch API reports `protected=false`; visible rulesets endpoint returns an empty list.
- Master `mission_state.json`, queue and continuity remain at Phase59.53 / 16-Nov checkpoint. The master queue's sequence string still refers to V5 portfolio research; the candidate queue retains the owner-directed P59-003-only override.
- The master V5 plan's Section 11 adoption snapshot still names P59-001 as current execution. The candidate V5 plan contains the dated 20-Nov owner execution directive superseding that stale pointer for current task sequencing only.
- Current master task records: P59-003 IN_PROGRESS; P59-001 PAUSED; P59-002 BLOCKED.
- No master write, merge, retarget or protected-state mutation occurred.

## 3. Implementation

### 3.1 Durable project counters

Added `quota_project_bucket_counters`, keyed by:

`project_id + bucket_id + provider_window_id`

It persists:
- `reserved_units`
- `committed_units`
- `uncertain_units`
- `updated_at_epoch`

A schema migration backfills attributable historical reservations into project counters and marks the migration version in a durable migration table. Legacy unattributed rows are not silently assigned to a project.

### 3.2 Server-side fair-share policy

The pinned ledger reads:
- `NEXUS_QUOTA_PROJECT_POLICIES` for per-project `maxUnitsByBucket`.
- `NEXUS_QUOTA_BUCKET_POLICIES` for `globalProtectedReserveUnits`, safety reserve, recovery reserve and telemetry freshness limits.

Missing or malformed project caps fail closed. A project cap is evaluated using its reserved + committed + uncertain units for the same bucket/provider window.

### 3.3 Atomic global and project accounting

Inside the Durable Object `transactionSync` admission transaction:
1. Verify pinned installation identity and caller/project/repository/task policy.
2. Resolve server-registered operation cost.
3. Read project counter and reject if project cap would be exceeded.
4. Read global bucket counter and reject if provider capacity, safety reserve, recovery reserve or protected global reserve would be breached.
5. Update global and project reservation counters together.
6. Persist project/repository/workflow-run/task attribution with the reservation.

Settlement, explicit uncertain transition and reservation expiry move project counters in parallel with the installation-wide counters. Counter underflow/unsafe values throw and roll back the transaction.

The protected reserve is retained conservatively using the maximum of the stored reserve and current server policy for the provider window.

### 3.4 Synthetic contention proof

The Phase59.77 Workerd test exercises:
- P10CR synthetic project cap.
- Separate synthetic read-only project identities.
- A protected installation-wide reserve.
- Ten concurrent requests against a project cap of three.
- Duplicate settlement replay.
- Reserved-to-uncertain accounting.
- Project-scoped and global snapshot readback.

Observed result: 3 reservations admitted, 7 denied by `PROJECT_FAIR_SHARE_CAP`; the overflow project was denied by global capacity/protected reserve; settlement replay was idempotent; uncertain units remained charged to the correct synthetic project and global bucket.

All project identities are test fixtures. No other project repository or queue was accessed or modified.

## 4. Exact-head CI

Tested code head: `8a4937fd0a30556493416e56b921245c17c7cae1`.

| Workflow | Run | Event | Result |
|---|---:|---|---|
| Phase59.35 Workers runtime | [#46353955748](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46353955748) / #597 | push | SUCCESS |
| Phase59.35 Workers runtime | [#46353960730](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46353960730) / #598 | pull_request | SUCCESS |

Both runs tested the exact same SHA `8a4937fd0a30556493416e56b921245c17c7cae1`.

| Test group | Result |
|---|---:|
| Independent-host offline client tests | 32/32 |
| AI task-scope guard | 20/20 |
| Constrained publisher | 57/57 |
| Summary schema | 22/22 |
| Artifact provenance | 26/26 |
| Python tests total | 125/125 |
| Cloudflare Workers/workerd | 88/88 across 5 files |
| Isolated Phase59.63 cross-run test | 1/1 |
| Workflow YAML syntax | 5/5 |
| npm lockfile | 165 packages; integrity verified |

Total enumerated test cases: 246, plus five workflow YAML syntax validations.

## 5. Failed attempts and corrections retained

| Run | Failure observed | Disposition |
|---|---|---|
| [#46351805402](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46351805402) | Two project reservation assertions received WAITING_FOR_QUOTA instead of RESERVED in the initial fixture | Superseded by subsequent project policy/telemetry fixture corrections |
| [#46352152315](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46352152315) | Fair-share fixture received provider-capacity exhaustion for the selected core bucket | Superseded by later test isolation/cost-bucket alignment |
| [#46352655285](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46352655285) | Settlement returned REJECTED because the test supplied `actualByBucket.core` while the reservation used the `graphql` bucket | Corrected in `8a4937fd0a30556493416e56b921245c17c7cae1`; both settlement and replay now report `actualByBucket.graphql` |

The final correction changes the test fixture only; it does not weaken ledger validation. The ledger correctly rejected a settlement whose bucket set did not match the reservation. Fetch-back verified both settlement calls now match the registered `graphql` reservation.

## 6. Residual security and production blockers

1. The P10CR production quota client still uses legacy `env.QUOTA_LEDGER`; the pinned binding is currently exercised only by the Workerd test configuration.
2. No real GitHub App installation ID is owner-verified or configured in production.
3. Workflow-run attribution is still syntactically validated against caller policy; GitHub OIDC signature/claims are not yet verified.
4. Dedicated least-privilege Compute and Publisher Apps remain unverified/unapproved.
5. Master branch protection is false and no visible rulesets exist.
6. PR stack remains sequential and unmerged. PRs #61, #62 and #63 are open/draft; submitted reviews are zero.
7. PR #51 exact-head runtime remains cancelled without a fresh PASS.
8. Master still has the legacy write-capable mission worker; candidate read-only compute and constrained publisher changes are not canonical until the stack is sequentially reviewed and merged.
9. No production Cloudflare deployment, independent physical-host contention proof, 7-day soak or 30-day soak exists.

### Required next engineering work

- Phase59.78: production pinned-client adapter with no legacy fallback; cryptographic GitHub OIDC attestation; project-counter expiry, stale-lease, uncertain-reconciliation, migration and eviction/reconstruction tests.
- Keep real App installation, branch protection, sequential stack review and publisher activation owner-gated.
- Only after these prerequisites, begin independent physical-host testing and 7/30-day soak.

## 7. Control-plane fetch-back commits

The candidate control plane was updated sequentially and each write was fetched back:

- `control/mission_state.json`: `a673a3d90e5ac4f08697ef9297bc54df8f6755a1`
- `control/automation_queue.json`: `f8c1d6541ee3dc35001115a5450b9aa0ec974328`
- `federation/PROJECT_FEDERATION_REGISTRY.json`: `e42e84defc48e838053bf6c033d8ee565eb764d6`
- `PROJECT_CONTINUITY.md`: `16ec4ed473c34911dbdb3b2cdb0d1cb7cb1f17f9`

This report is created after those control-plane writes. A machine-readable manifest records the complete checkpoint and CI evidence.

## 8. Safety and financial invariants

- Production flags: OFF.
- AI inference: disabled; inference requests: 0.
- Live provider calls: 0.
- External provider requests in tests: 0.
- GitHub App tokens minted: 0.
- Cloudflare deployment: not performed.
- Authorized spend: ₹0.
- Verified PCNE: ₹0.
- Verified bank-settled receipts: ₹0.
- No KYC, legal acceptance, billing, public release, payment, wallet signing or money movement.
- Other project repositories remain isolated/read-only.
- No generated code was executed.

**Final disposition:** Phase59.77 candidate code and exact-head synthetic Workerd tests PASS. P59-003 production acceptance is NOT achieved. P59-003 remains sole active P0; P59-001 PAUSED; P59-002 BLOCKED.
