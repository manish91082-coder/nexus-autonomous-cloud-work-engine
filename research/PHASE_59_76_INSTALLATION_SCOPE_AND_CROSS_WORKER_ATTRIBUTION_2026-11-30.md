# Phase 59.76 — Installation-Scope Pinning, Reservation Attribution and Cross-Worker Workerd Verification

**Date:** 2026-11-30  
**Mission:** ₹10 Cr Autonomous Revenue Ecosystem  
**Task:** P59-003, sole active P0  
**Canonical repository:** `manish91082-coder/nexus-autonomous-cloud-work-engine`  
**Canonical master HEAD:** `8856bf908f93e265cefd5c739f7f46b3dd995b3c` (unchanged)  
**Candidate branch:** `phase59-76-installation-scope-attribution`  
**Parent branch:** `phase59-75-global-quota-scope-audit`  
**Tested code head:** `363821a31c6cf5380ccc8b177cc9070250ec139f`

## 1. Decision

**CODE AND WORKERD REGRESSION TESTS PASS; PRODUCTION INTEGRATION NO-GO.**

Phase59.76 adds server-side installation-scope pinning and policy-bound reservation attribution to the Durable Object quota ledger. A second independently authenticated Worker fixture now uses the same pinned Durable Object namespace, proving shared admission across two synthetic repositories and two workflow-run identities in Cloudflare Workerd.

This is not physical multi-host evidence, a real GitHub App installation, a production deployment, or proof of cross-project fair-share enforcement. The P10CR production client still binds to the legacy `QUOTA_LEDGER` name; the pinned binding is currently exercised only by the Workerd test configuration. Keep all production clients and provider activity disabled.

## 2. Canonical baseline and governance

- Master ref independently read: `8856bf908f93e265cefd5c739f7f46b3dd995b3c`.
- Master branch API reports `protected=false`; visible repository rulesets endpoint returned an empty list.
- Master Worker #638 / run [46319065905](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46319065905) succeeded on the exact master SHA. Its log reports `POLL_OK`, selects P59-003, returns `WAITING_FOR_OWNER_CONFIGURATION`, and makes zero inference requests.
- Master Continuity Guard #443 / run [46254840018](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46254840018) succeeded on the exact master SHA: 111 checks, zero errors.
- P59-003 remains `IN_PROGRESS`, sole active P0. P59-001 remains `PAUSED`; P59-002 remains `BLOCKED`.
- PRs #60 and #61 remain draft/unmerged. No master write or merge was performed.
- Phase59.31 forensic baseline remains the historical origin: `research/PHASE_59_31_SWARM_FIRST_FORENSIC_AUDIT_AND_RECOVERY_2026-11-15.md`. Its findings included a per-invocation quota guard rather than a global arbiter, a dispatcher disconnected from durable execution/specialists, incomplete compute/publisher separation, and unverified repository protections. Later phases have added candidate components, but they are not canonical until the sequential PR stack is reviewed and merged.

## 3. Implementation and exact commits

| Commit | Change |
|---|---|
| `33d87add0094d86feecf08bfbcdb44df81f8dacf` | Pin installation scope/window, require structured caller policy, persist project/repository/run/task attribution |
| `f314da29660c58e747747975f50ff1f0a0ddfff5` | Add initial pinned-scope Workerd tests |
| `9d76caec3de8dd08bc08e43048836d2d652b4daf` | Register the pinned Durable Object namespace in the Workerd host configuration |
| `0eefba35559d2db47da3eb893a0b89168122a3e9` | Allow the auxiliary Worker fixture to bind to the pinned ledger |
| `b4274478500383ef9b080bf2266cadbdb093a572` | Add an independently authenticated secondary pinned caller fixture |
| `703a22e8eda793293849e9d221510f113af85d5a` | First cross-caller test attempt; test fixture later corrected |
| `c369268522073cc43701539beffbe750cd17d5bf` | Add isolated search-bucket test policy |
| `363821a31c6cf5380ccc8b177cc9070250ec139f` | Final test isolation and cross-worker regression |

### Security behavior now present in the candidate

1. `QuotaLedgerDO` defaults to requiring a pinned scope.
2. The server environment must contain `NEXUS_QUOTA_INSTALLATION_SCOPE` and `NEXUS_QUOTA_LEDGER_WINDOW_ID`; missing values fail closed with `WAITING_FOR_OWNER_CONFIGURATION`.
3. A request whose credential scope or ledger window differs from the server-pinned values is rejected before quota mutation.
4. A structured caller policy must bind the caller to one installation scope, one project ID, repository allowlist and task allowlist.
5. Reservation admission checks project ID, repository membership, numeric workflow-run ID shape and task membership against that policy.
6. Reservation rows now persist `project_id`, `repository`, `workflow_run_id` and `task_id`, with a project/status/time index.
7. Project snapshots filter reservation rows to the caller's configured project; shared provider bucket counters remain installation-wide.
8. The legacy test host explicitly opts out of pinning for compatibility with older regression tests. That compatibility host must not become the production P10CR binding.

## 4. Exact-head CI and test evidence

Final code head `363821a31c6cf5380ccc8b177cc9070250ec139f` passed [Phase59.35 run #46348181502](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46348181502).

| Test group | Result |
|---|---:|
| Independent-host offline client tests | 32/32 |
| AI task-scope guard | 20/20 |
| Constrained publisher tests | 57/57 |
| Summary schema tests | 22/22 |
| Artifact provenance tests | 26/26 |
| Cloudflare Workers/workerd suite | 87/87 across 5 files |
| Isolated Phase59.63 cross-run runtime test | 1/1 |
| Workflow YAML syntax | 5/5 |
| npm lockfile integrity | PASS, 165 package entries |

Total enumerated test cases: 245. Dependency installation used the committed lockfile and disabled lifecycle scripts. Node 22.16.0 and npm 11.6.3 were verified. The run emitted a Node 20 action deprecation warning for the pinned setup-node action; it did not fail the run.

### Pinned-ledger tests

Four tests pass:

- Alternate installation scope and alternate ledger window are rejected.
- Project, repository, task and malformed workflow-run attribution are rejected when outside the structured caller policy.
- Project/repository/workflow-run/task attribution persists in the same installation-wide ledger across two synthetic repository identities.
- Two independently authenticated Worker services, two repository identities and two workflow-run IDs reserve against one pinned Durable Object; a duplicate replay is suppressed and the shared search bucket records exactly 20 reserved units.

### Superseded failures and corrections

- Run [#46346586540](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46346586540) failed because the pinned Durable Object namespace was not registered in the Workerd host service. Commit `9d76caec` registered the namespace; run [#46346727979](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46346727979) passed on the corrected code head.
- Run [#46347858066](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46347858066) failed because the test attempted to advance a provider reset window before the existing window had elapsed. The fixture was changed to use a separate search bucket.
- Run [#46348146725](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46348146725) reproduced that same test-fixture isolation issue before the test was moved to the isolated search bucket. Final exact-head run #46348181502 passed.

These were test-harness/configuration failures, not observed quota oversubscription or a production exploit. They remain recorded rather than being erased.

## 5. Evidence boundary and unresolved blockers

The candidate does **not** yet prove:

1. A real GitHub App installation ID is owner-verified and bound to the deployment environment. The Workerd fixture uses the synthetic scope `github-app-installation:p10cr-test`.
2. The production quota client uses the pinned binding. `cloud/swarm/quota-ledger-client.mjs` still looks up `env.QUOTA_LEDGER`; the pinned binding is currently wired only in the test harness.
3. Workflow-run attribution is cryptographically authenticated. The current implementation checks that `workflowRunId` is numeric and policy-allowed; it does not yet verify a GitHub OIDC token's repository, workflow, run ID, attempt and SHA claims.
4. Per-project fair-share caps exist. The candidate persists and filters project attribution but does not yet enforce per-project admission ceilings within the global installation bucket.
5. Independent physical hosts contend against one deployed Durable Object namespace. Current cross-worker evidence is Workerd-only.
6. The GitHub App owner approval packet is approved, either dedicated App is installed, or production branch rulesets are enforced.
7. PR #51 has a fresh exact-head runtime PASS; its previous runtime run was cancelled.
8. The complete PR stack is merged, master compute is read-only, and exactly one constrained publisher is active.
9. A 7-day and then 30-day cloud soak has completed.

The current test proves two Worker services resolve the same synthetic pinned Durable Object namespace. It is not proof of a real GitHub App installation, hosted cross-run production quota, independent physical hosts or production availability.

## 6. Safety and financial invariants

- Production flags: OFF.
- AI inference: disabled; inference requests: 0.
- Live provider calls: 0.
- External provider requests from tests: 0.
- GitHub App tokens minted: 0.
- Cloudflare deployment: not performed.
- Authorized spend: ₹0.
- Verified PCNE: ₹0.
- No KYC, legal acceptance, billing, public release, payment, wallet signing or money movement.
- Other project repositories remain isolated and read-only. The cross-worker test uses only synthetic P10CR fixtures.

## 7. Next engineering step — Phase59.77

1. Create a dedicated production client path that can use only the pinned installation ledger; do not silently fall back to the legacy unpinned binding.
2. Derive the installation scope from the owner-verified GitHub App installation identity in server-controlled configuration; never accept it from a worker request.
3. Verify GitHub OIDC claims for repository, workflow identity, run ID, run attempt and commit SHA before trusting run attribution.
4. Add per-project fair-share caps and a protected global reserve inside the same atomic admission transaction. Keep any non-P10CR projects synthetic/read-only until separately validated.
5. Add pinned-scope tests across multiple caller identities and project identities, including concurrent cap contention, duplicate delivery, uncertain accounting and project-isolation readback.
6. Re-run exact-head CI and fetch back every artifact/control-plane write.
7. Keep real App installation, production deployment, provider calls, inference, multi-host proof and soak owner-gated.

**Final disposition:** Phase59.76 code/test work is accepted as a candidate engineering checkpoint. P59-003 production acceptance is NOT achieved. Do not resume P59-001 or P59-002.
