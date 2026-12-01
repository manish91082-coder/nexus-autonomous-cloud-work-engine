# Phase59.78A — GitHub Actions OIDC Attestation for the Pinned Quota Ledger

**Checkpoint date:** 2026-12-01  
**Mission:** ₹10 Cr Autonomous Revenue Ecosystem  
**Task:** P59-003, sole active P0  
**Status:** CANDIDATE CODE AND EXACT-HEAD CI PASS; PRODUCTION NOT INTEGRATED

## 1. Canonical baseline and task authority

- Canonical repository: `manish91082-coder/nexus-autonomous-cloud-work-engine`
- Live master HEAD: `8856bf908f93e265cefd5c739f7f46b3dd995b3c` (unchanged; no direct master write or merge)
- Candidate branch: `phase59-78-oidc-attested-quota-client`
- Tested code head: `d1f6b5337ed8e8838277bfbfbf0399cc5d8f82d5`
- PR #64: [OPEN / DRAFT / MERGEABLE / UNMERGED](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/pull/64), stacked on PR #63 / Phase59.77
- PR #61, #62 and #63 remain open draft/unmerged predecessors; PR #64 has zero submitted reviews.
- P59-003 remains the only active P0. P59-001 remains PAUSED. P59-002 remains BLOCKED.

The V5 Section 11 adoption snapshot still contains an older P59-001 pointer. The queue's owner-directed execution override explicitly supersedes that snapshot for current task sequencing only. The V5 safety and revenue-recognition rules remain intact. No revenue-source ranking, product discovery/build, unrelated asset discovery or other project execution was restarted.

## 2. Source documents read and current-head inventory

Read on the canonical repository: `MASTER_PLAN_10CR_AUTONOMOUS_REVENUE_ECOSYSTEM_V5.md`, `PROJECT_CONTINUITY.md`, `control/mission_state.json`, `control/automation_queue.json`, `federation/PROJECT_FEDERATION_REGISTRY.json`, and `research/PHASE_59_31_SWARM_FIRST_FORENSIC_AUDIT_AND_RECOVERY_2026-11-15.md`.

The Phase59.31 report audited master `e41e60a90b6f19da2d3aa7bce21c7ad6a149f15a`: 376 tree entries and 23 workflow files. It is a historical baseline, not the current-head inventory. The later Phase59.55 report and a fresh recursive-tree read at current master `8856bf...` establish 441 tree entries and 29 workflow files.

Current master inventory, cross-checked against `research/PHASE_59_55_CURRENT_HEAD_SWARM_SECURITY_INVENTORY_2026-11-17.md`:

- 29 GitHub Actions workflow files.
- 17 Python modules and 18 cloud JavaScript modules.
- One package manifest and zero lockfiles on master.
- Six workflows contain mutable action tags (19 mutable `uses` references).
- Three workflows retain `contents: write`; two workflows have no explicit timeout.
- The scheduled mission worker still has `contents: write`; its workflow does not yet grant `id-token: write`.
- Master `cloud/swarm/worker-tests/package.json` still uses a mutable `latest` plugin and a ranged Vitest version. The 165-package lockfile is present only in the unmerged candidate stack (introduced in PR #47), not master.
- The master quota client still uses the legacy `QUOTA_LEDGER` binding. The pinned OIDC verifier in this phase is not yet wired into that client.
- `SwarmRunDO` provides a cloud Durable Object ledger prototype, but the scheduled Python worker is not connected to the durable specialist dispatcher. The local SQLite/subprocess durable-execution prototype is not activated and is not a production runtime dependency.
- The ten specialist handlers remain deterministic, proposal-only shadow handlers. They are not yet production model agents.
- The candidate stack contains read-only compute / constrained-publisher code, but master still has the older write-capable worker. No master permissions were changed.

## 3. Phase59.78A implementation

### 3.1 Cryptographic GitHub Actions OIDC verifier

`cloud/swarm/github-actions-oidc.mjs` verifies the signed JWT against owner-supplied public JWKS without fetching keys from the network. The verifier pins RS256 and checks:

- issuer and exact audience;
- token issue, not-before and expiry times;
- repository ID, repository owner and owner ID;
- allowed branch ref and ref type;
- exact workflow path and an explicit allowlist of immutable `workflow_sha` values;
- event name and subject;
- workflow run ID, run attempt, source commit SHA and token JTI.

Missing JWKS, repository policy, workflow path or workflow SHA fails closed. The OIDC token digest is included in the existing HMAC request envelope; the token itself is not copied into durable records.

### 3.2 Reservation identity and mutation fencing

The pinned quota Durable Object now requires the owner-pinned installation scope and ledger window, plus a structured caller/project policy. Reservation admission binds project, repository, run ID, run attempt, commit SHA, ref, workflow path, workflow SHA and task ID to verified OIDC claims.

The reservation row persists `workflow_sha`. Settlement, uncertain transition, renewal, secondary-limit, reconciliation and reservation-linked telemetry mutations compare the stored run identity to the verified caller identity. Rejection diagnostics expose only mismatched field names, never claim values or tokens.

### 3.3 Test fixture correction

The synthetic RSA test key's CRT coefficient was mathematically inconsistent and caused WebCrypto import failures. It was corrected and explicitly marked TEST-ONLY. The test suite was also corrected to use approved signing identities for negative repository claims, derive workflow refs from the overridden repository, use the current reservation prefix, isolate provider reset windows, and settle the exact bucket reserved by the test.

These were synthetic fixture defects, not production provider failures. No real signing key, GitHub App credential or owner secret was used.

## 4. Exact-head verification

Final exact-head PR workflow:

- [Phase59.35 run #645](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46576234562)
- Conclusion: SUCCESS
- Tested SHA: `d1f6b5337ed8e8838277bfbfbf0399cc5d8f82d5`
- Workers runtime: 91/91 across five files
- Separate Phase59.63 cross-run test: 1/1
- Offline host tests: 32/32
- Python tests: 125/125
- Workflow YAML syntax: 5/5
- Candidate lockfile packages verified: 165

Total enumerated test cases: 249, plus five workflow YAML syntax checks.

### Superseded failures retained in the audit trail

- Run `46572864830`: synthetic RSA JWK import failed because the test-only CRT coefficient was invalid; corrected.
- Run `46574139786`: four negative/multi-caller fixture assumptions were incorrect; corrected.
- Run `46575368137`: two stale fixture assumptions remained; superseded by later corrections.
- Run `46575540816`: settlement test supplied the wrong bucket set; ledger correctly rejected it.
- Run `46575984245` and PR run `46575991938`: same superseded settlement-bucket fixture defect; corrected by aligning all replay/settlement payloads to `code_search`.
- Latest exact-head run #645 passed all tests. Superseded/cancelled push runs were caused by the workflow's shared concurrency group; they are not counted as test failures.

## 5. Latest master workflow evidence

- Master Worker #652: [run 46439783825](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46439783825), SUCCESS on master HEAD `8856bf...`. Log confirms `POLL_OK`, selected P59-003, `WAITING_FOR_OWNER_CONFIGURATION`, zero inference requests.
- Master Guard #456: [run 46417252586](https://github.com/manish91082-coder/nexus-autonomous-cloud-work-engine/actions/runs/46417252586), SUCCESS, 111 checks, zero errors.
- No newer master-branch worker/guard run was returned in the live workflow-run query. The worker workflow declares a five-minute schedule, so schedule freshness remains an operational observation to investigate; no claim is made that the workflow is disabled.

## 6. Production blockers — NOT cleared

1. `quota-ledger-client.mjs` still uses legacy `QUOTA_LEDGER`; no pinned client integration or no-fallback production path exists yet.
2. The scheduled compute workflow does not yet obtain an OIDC token through a dedicated least-privilege `contents: read` / `id-token: write` identity.
3. Cloud-only runner-environment claim enforcement remains to be added before client activation.
4. Real GitHub App installation identity, owner-configured JWKS, repository/workflow SHA allowlists and owner approval remain absent.
5. Master branch protection / ruleset owner verification remains unresolved; master still has a write-capable mission worker.
6. PR #51 still lacks a fresh exact-head runtime PASS in the reviewed continuity evidence.
7. Independent physical multi-host tests and 7/30-day soak have not started.
8. The specialist graph and durable execution store are not yet wired into the scheduled mission dispatcher.

PR #64 is draft/open/mergeable/unmerged and has no reviews. No PR was merged. No Cloudflare deployment, provider API request, App token mint, publisher action, public release, KYC, legal acceptance, billing, payment or money movement occurred.

## 7. Safety and economics

- Authorized spend: ₹0.
- Verified realized net receipts / PCNE: ₹0.
- AI inference: disabled; zero requests.
- Live provider calls: 0.
- Publisher tokens minted: 0.
- Production feature flags: OFF.
- Other project repositories: unchanged and read-only.

## 8. Next engineering phase: Phase59.78B

1. Integrate the quota client with `PINNED_QUOTA_LEDGER`; remove the legacy fallback for the P59-003 production path.
2. Obtain GitHub OIDC only inside a dedicated GitHub-hosted, read-only compute workflow with `contents: read` and narrowly scoped `id-token: write`; no publisher credentials in compute.
3. Enforce `runner_environment=github-hosted`, exact workflow path/SHA allowlists, immutable run/attempt/commit identity and all attribution fields on reserve, settlement, uncertainty and telemetry.
4. Fail closed with `WAITING_FOR_OWNER_CONFIGURATION` when owner scope/JWKS/policy is missing. No paid fallback, no live provider request and no inference.
5. Add client-to-Durable-Object contract tests, cross-run/cross-repository contention tests, eviction/restart and uncertain-settlement tests, then exact-head CI.
6. Only after code gates pass, refresh the least-privilege GitHub App owner packet and request owner-controlled installation/configuration. Physical multi-host tests and 7/30-day soak remain later gates.

P59-001 must remain PAUSED and P59-002 BLOCKED until the complete P59-003 acceptance gates pass.
