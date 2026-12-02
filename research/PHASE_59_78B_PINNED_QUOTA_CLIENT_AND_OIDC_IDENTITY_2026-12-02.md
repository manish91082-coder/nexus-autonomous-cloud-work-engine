# Phase59.78B — Pinned Quota Client and GitHub Actions OIDC Identity

**Checkpoint date:** 2026-12-02  
**Mission:** ₹10 Cr Autonomous Revenue Ecosystem  
**Task:** P59-003, sole active P0  
**Status:** CODE-LEVEL INTEGRATION AND EXACT-HEAD CI PASS; PRODUCTION NOT ACTIVATED

## 1. Canonical repository and execution boundary

- Repository: `manish91082-coder/nexus-autonomous-cloud-work-engine`
- Live canonical master HEAD: `8856bf908f93e265cefd5c739f7f46b3dd995b3c` (unchanged throughout this phase)
- Candidate branch: `phase59-78b-pinned-quota-client`
- PR #65: [OPEN / DRAFT / MERGEABLE / UNMERGED](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/pull/65), stacked on PR #64
- Tested code HEAD: `7ff7b64d9184263e06e7d0db294c4463700c5dad`
- Exact-head PR CI: [run #46808328800 — SUCCESS](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46808328800)
- Master Worker: [run #46769977873 — SUCCESS](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46769977873)
- Master Guard: [run #46731520174 — SUCCESS](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46731520174)

No direct master write, PR merge, deployment, GitHub App token minting, provider request, AI inference, billing, KYC, legal acceptance, public release, payment or money movement occurred.

## 2. Source reconciliation and task state

The following canonical master files were read before implementation:

- `MASTER_PLAN_10CR_AUTONOMOUS_REVENUE_ECOSYSTEM_V5.md`
- `PROJECT_CONTINUITY.md`
- `control/mission_state.json`
- `control/automation_queue.json`
- `federation/PROJECT_FEDERATION_REGISTRY.json`
- `research/PHASE_59_31_SWARM_FIRST_FORENSIC_AUDIT_AND_RECOVERY_2026-11-15.md`

The Phase59.31 forensic report is a historical baseline (master HEAD `e41e60a9`, 376 tree entries, 23 workflows). The current live master HEAD is `8856bf908f93e265cefd5c739f7f46b3dd995b3c`, with 441 recursive tree entries and 29 workflow files. Later Phase59.52/53 reports show that a project-cell SwarmRunDO was added, but the scheduled Python mission worker was not wired to it.

Live task records remain:
- P59-003: `IN_PROGRESS`, sole active P0
- P59-001: `PAUSED`
- P59-002: `BLOCKED`

A governance drift remains on canonical master: V5's adoption snapshot still points to P59-001, master mission_state still records the older Phase59.53 checkpoint and stale `last_verified_head=d6d78ed5`, and master queue sequence mode still describes V5 portfolio aggregation. The candidate queue carries the explicit owner-directed P59-003-first override. This phase updates only the candidate branch; the control-plane correction must enter master through the reviewed sequential PR stack, never through a direct master edit.

## 3. Current-master workflow, runtime and dependency inventory

Verified from the recursive tree at `8856bf908f93e265cefd5c739f7f46b3dd995b3c`:

| Inventory | Current master |
|---|---:|
| Recursive tree entries | 441 |
| GitHub Actions workflow files | 29 |
| Python scripts | 17 |
| Cloud/Worker JavaScript modules | 18 |
| Python test files | 15 |
| JSON schemas | 5 |
| Package manifests | 1 |
| Lockfiles | 0 |

The current-master security inventory recorded by Phase59.55 remains applicable: all workflows have explicit permissions; three workflows still request `contents:write`; six workflows use mutable action references; two workflows lack explicit timeouts. The main master mission worker remains write-capable. Its latest run selected P59-003 and returned `WAITING_FOR_OWNER_CONFIGURATION`; inference requests were zero.

The only master package manifest is `cloud/swarm/worker-tests/package.json`. Master has no lockfile. The candidate stack carries a version-3 lockfile with 165 package entries and verifies pinned package versions before tests. The workflow uses `npm ci`, not an unbounded install, and the CI dependency install uses `--ignore-scripts`.

The candidate mission worker now has `contents:read`, `persist-credentials:false`, no direct Git push, and hard-false AI/owner/provider flags. The constrained publisher remains a separate workflow; no publisher App token was minted.

## 4. Pinned quota client and OIDC identity changes

Phase59.78B completes the client-side portion of the installation-pinned quota path:

1. The P10CR quota client uses only the server-pinned `PINNED_QUOTA_LEDGER` binding.
2. There is no fallback to the legacy `QUOTA_LEDGER` binding. Missing pinned configuration fails closed into owner-configuration waiting.
3. The client carries a GitHub Actions OIDC token digest inside the HMAC request envelope. The client-side decoded claims are untrusted hints only; the Durable Object performs authoritative signature and claim verification.
4. Server-side verification pins issuer, audience, time bounds, repository and owner IDs, ref/ref type, workflow path, immutable workflow SHA, event, subject, runner environment, run ID, run attempt and commit SHA.
5. Reservation records persist repository, project, task, workflow run/attempt, commit, ref, workflow reference/SHA and runner environment. Settlement, uncertainty, renewal and reservation-linked telemetry are fenced to the original identity.
6. The read-only shadow worker calls the pinned client. It receives the OIDC token through its internal request envelope and does not log or persist the token.
7. A dedicated OIDC probe workflow is owner-gated by `NEXUS_GITHUB_OIDC_PROBE_ENABLED`. Its token request permission is job-scoped `id-token:write`, with repository contents remaining read-only. The token is not printed or uploaded.

Important integration boundary: the scheduled `mission-autonomous-worker.yml` still does not request an OIDC token or invoke the pinned quota client. The OIDC probe is separate and remained disabled; no real GitHub-issued token was requested. The production quota client is therefore not yet live in the scheduled mission path.

## 5. Exact-head verification

[PR run #46808328800](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46808328800) passed on exact tested code HEAD `7ff7b64d9184263e06e7d0db294c4463700c5dad`.

| Test group | Result |
|---|---:|
| Workers runtime, 5 files | 90 passed, 2 skipped, 92 collected |
| Independent offline host tests | 32/32 |
| Python safety/publisher/schema/provenance tests | 125/125 |
| Phase59.63 cross-run runtime integration | 1/1 |
| Workflow YAML syntax | 5/5 |
| Candidate lockfile | 165 packages verified |

The two skipped Workers tests are reported as skipped, not counted as passes. No real external provider request was made; cross-run and host suites use synthetic/offline fixtures.

## 6. Failure history and corrections

Failures were retained and corrected without weakening server checks:

- Runs #46805555770 and #46805561454: Miniflare could not resolve the test-only Phase59.56 host Durable Object namespaces. The two test host services now bind their own namespace identities rather than pointing to the primary host. No production binding changed.
- Runs #46806681249 and #46806690560: the second reset-window telemetry fixture omitted the pinned `RESET_WINDOW`; the server correctly rejected the mismatched partition. The fixture now supplies `RESET_WINDOW` explicitly.
- Runs #46807014320, #46807337770 and #46807343264: the snapshot fixture read the default `WINDOW` namespace instead of the reset namespace. The test now reads back the same `RESET_WINDOW` Durable Object.
- Runs #46807554487, #46808068257 and #46808072664: the test treated `provider_window_id` as a top-level reservation column. The schema stores provider-window identity inside `reserved_by_bucket_json`; the assertion now reads `core.providerWindowId` from that persisted JSON.
- The test's wall-clock sleep was replaced with a bounded synthetic observation exactly at the provider reset boundary (no more than five seconds ahead), preserving the server's future/stale telemetry checks while removing timing nondeterminism.

Final exact-head run #46808328800 passed. Earlier failed and superseded runs remain part of the audit trail.

## 7. Owner, production and acceptance gates

| Gate | Current disposition |
|---|---|
| Least-privilege GitHub App packet | Prepared; not approved |
| Compute App installation | Not verified |
| Publisher App installation | Not verified |
| Owner-approved production JWKS/allowlist | Not supplied |
| OIDC probe variable | Disabled |
| Real OIDC token request | 0 |
| Production pinned client in scheduled worker | Not integrated |
| Master branch protection/rulesets | Not independently verified |
| Visible rulesets API | Empty array |
| Branch-protection API | HTTP 403 to connected integration |
| Independent physical multi-host tests | Not started |
| 7-day soak | Not started |
| 30-day soak | Not started |

The owner packet remains [P59-003 GitHub App least-privilege approval packet](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/blob/master/governance/P59-003_GITHUB_APP_LEAST_PRIVILEGE_OWNER_APPROVAL_PACKET_2026-11-16.md). It specifies a read-only Compute App and a single constrained Publisher App with no ruleset bypass. App creation, installation, private-key handling and secret configuration remain owner actions. No private key or credential was requested.

## 8. Mission invariants

- P59-003 remains the sole active P0.
- P59-001 remains PAUSED.
- P59-002 remains BLOCKED.
- No product/source ranking or unrelated asset discovery was resumed.
- Other project repositories remain isolated/read-only.
- Specialist graph has ten roles: evidence collection, research, red team, payout eligibility, unit economics, rights/policy, engineering, QA, distribution readiness and revenue reconciliation. All ten are deterministic proposal-only handlers and currently return HOLD; no trusted external evidence is connected.
- The durable SwarmRunDO and specialist graph exist in the candidate stack and have shadow runtime tests, but the scheduled Python mission worker still only performs its bounded queue poll and hard-disabled AI executor. The durable dispatcher is not yet wired into that scheduled path.
- AI inference requests: 0. External provider calls: 0. Publisher App tokens: 0. Authorized spend: ₹0. Verified PCNE: ₹0.

## 9. Next engineering phase

**Phase59.79 — Scheduled Mission Worker Durable Dispatcher Integration**

1. Wire the existing project-cell SwarmRunDO and ten-role deterministic specialist graph into the scheduled read-only mission worker in shadow mode.
2. Persist execution identity, lease, fencing token, idempotency key, specialist proposal hashes and checkpoints; verify restart/eviction recovery and stale-run rejection.
3. Keep model inference, external network, code execution, repository writes, publisher and money actions hard-disabled.
4. Prepare the separate owner-gated OIDC token handoff to the pinned quota client, but do not enable the probe or request a real token until the owner-approved public JWKS and immutable workflow allowlist exist.
5. Re-run exact-head CI and candidate Worker/Guard checks, then continue PR-stack review without merging automatically.

No P59-001 resumption until all P59-003 acceptance gates pass.
