import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const primaryTestSecret = "primary-test-secret-0123456789abcdef";
const pinnedSecondaryTestSecret = "pinned-secondary-test-secret-0123456789abcdef";
const secondaryTestSecret = "secondary-test-secret-0123456789abcdef";
const shadowWorkerTestSecret = "shadow-worker-test-secret-0123456789abcdef";
const shadowWorkerSecondaryTestSecret = "shadow-secondary-test-secret-0123456789abcdef";
const swarmPrimaryTestSecret = "swarm-primary-test-secret-0123456789abcdef";
const swarmSecondaryTestSecret = "swarm-secondary-test-secret-0123456789abcdef";
const swarmDispatcherSecret = "swarm-dispatcher-test-secret-0123456789abcdef";
const dispatcherIngressSecret = "dispatcher-ingress-test-secret-0123456789abcdef";
const platformDispatcherSecret = "platform-dispatcher-test-secret-0123456789abcdef";
const phase59_56ProjectASecret = "p59-56-project-a-test-secret-0123456789abcdef";
const phase59_56ProjectBSecret = "p59-56-project-b-test-secret-0123456789abcdef";
const p10crCapTestSecret = "p10cr-cap-test-secret-0123456789abcdef";
const syntheticProjectBSecret = "synthetic-project-b-secret-0123456789abcdef";
const syntheticProjectCSecret = "synthetic-project-c-secret-0123456789abcdef";
const syntheticConcurrentSecret = "synthetic-concurrent-secret-0123456789abcdef";
const sharedQuotaNamespace = {
  className: "LegacyQuotaLedgerDO",
  scriptName: "p10cr-quota-ledger-host",
  useSQLite: true
};
const pinnedQuotaNamespace = {
  className: "QuotaLedgerDO",
  scriptName: "p10cr-pinned-quota-ledger-host",
  useSQLite: true
};
const pinnedQuotaNamespace59_56 = {
  className: "QuotaLedgerDO",
  scriptName: "p10cr-pinned-quota-ledger-host-59-56",
  useSQLite: true
};
const pinnedQuotaNamespace59_56Reset = {
  className: "QuotaLedgerDO",
  scriptName: "p10cr-pinned-quota-ledger-host-59-56-reset",
  useSQLite: true
};
const sharedSwarmRunNamespace = {
  className: "SwarmRunDO",
  scriptName: "p10cr-swarm-run-host",
  useSQLite: true
};
const sharedPlatformBudgetNamespace = {
  className: "PlatformBudgetDO",
  scriptName: "p10cr-platform-budget-host",
  useSQLite: true
};

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          NEXUS_QUOTA_STORE_ENABLED: "true",
          NEXUS_QUOTA_CALLER_ID: "primary",
          NEXUS_QUOTA_CALLER_SECRET: primaryTestSecret,
          NEXUS_GITHUB_OIDC_AUDIENCE: "nexus-p10cr-quota-ledger",
          NEXUS_GITHUB_OIDC_REPOSITORIES_JSON: JSON.stringify({"fixture-a/repo":{"repositoryId":"1001","owner":"fixture-a","ownerId":"501","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-b/repo":{"repositoryId":"1002","owner":"fixture-b","ownerId":"502","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-b/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-c/repo":{"repositoryId":"1003","owner":"fixture-c","ownerId":"503","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-c/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-d/repo":{"repositoryId":"1004","owner":"fixture-d","ownerId":"504","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-d/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-e/repo":{"repositoryId":"1005","owner":"fixture-e","ownerId":"505","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-e/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-f/repo":{"repositoryId":"1006","owner":"fixture-f","ownerId":"506","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-f/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"manish91082-coder/nexus-autonomous-cloud-work-engine":{"repositoryId":"1454085952","owner":"manish91082-coder","ownerId":"283637475","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]}}),
          NEXUS_SWARM_RUN_ENABLED: "true",
          NEXUS_SWARM_RUN_CALLER_ID: "primary",
          NEXUS_SWARM_RUN_CALLER_SECRET: swarmPrimaryTestSecret,
          NEXUS_PLATFORM_BUDGET_ENABLED: "true",
          NEXUS_PLATFORM_BUDGET_CALLER_ID: "dispatcher",
          NEXUS_PLATFORM_BUDGET_CALLER_SECRET: platformDispatcherSecret
        },
        durableObjects: {
          QUOTA_LEDGER: sharedQuotaNamespace,
          PINNED_QUOTA_LEDGER: pinnedQuotaNamespace,
          PINNED_QUOTA_LEDGER_59_56: pinnedQuotaNamespace59_56,
          PINNED_QUOTA_LEDGER_59_56_RESET: pinnedQuotaNamespace59_56Reset,
          SWARM_RUNS: sharedSwarmRunNamespace,
          PLATFORM_BUDGET: sharedPlatformBudgetNamespace
        },
        serviceBindings: {
          SECOND_CALLER: "p10cr-secondary-caller",
          PINNED_SECONDARY_CALLER: "p10cr-pinned-secondary-caller",
          SHADOW_WORKER: "p10cr-read-only-shadow-worker",
          SECOND_SHADOW_WORKER: "p10cr-read-only-shadow-worker-secondary",
          PHASE_59_44_SHADOW_WORKER: "p10cr-read-only-shadow-worker-phase-59-44",
          PHASE_59_46_PRIMARY: "p10cr-read-only-shadow-worker-phase-59-46-primary",
          PHASE_59_46_SECONDARY: "p10cr-read-only-shadow-worker-phase-59-46-secondary",
          PHASE_59_56_PROJECT_A: "p10cr-phase59-56-project-a",
          PHASE_59_56_PROJECT_B: "p10cr-phase59-56-project-b",
          P10CR_MISSION_DISPATCHER: "p10cr-mission-dispatcher-shadow"
        },
        workers: [
          {
            name: "p10cr-swarm-run-host",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./swarm-run-host.mjs" },
              { type: "ESModule", path: "./swarm-run-do.mjs" }
            ],
            bindings: {
              NEXUS_SWARM_RUN_ENABLED: "true",
              NEXUS_SWARM_RUN_CALLER_KEYS: JSON.stringify({
                primary: swarmPrimaryTestSecret,
                secondary: swarmSecondaryTestSecret,
                dispatcher: swarmDispatcherSecret
              }),
              NEXUS_SWARM_RUN_CALLER_POLICIES: JSON.stringify({
                primary: ["register", "approve", "claim", "heartbeat", "checkpoint", "complete", "fail", "recover", "snapshot"],
                secondary: ["claim", "heartbeat", "checkpoint", "complete", "fail", "snapshot"],
                dispatcher: ["register", "claim", "heartbeat", "checkpoint", "complete", "fail", "snapshot"]
              })
            },
            durableObjects: {
              SWARM_RUNS: sharedSwarmRunNamespace
            }
          },
          {
            name: "p10cr-quota-ledger-host",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-host.mjs" },
              { type: "ESModule", path: "./quota-ledger-do.mjs" },
              { type: "ESModule", path: "./github-actions-oidc.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_RESERVATION_TTL_SECONDS: "30",
              NEXUS_QUOTA_MAX_RESERVATION_LIFETIME_SECONDS: "300",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_QUOTA_CALLER_KEYS: JSON.stringify({
                primary: primaryTestSecret,
                secondary: secondaryTestSecret,
                shadow: shadowWorkerTestSecret,
                "shadow-secondary": shadowWorkerSecondaryTestSecret,
                "phase59-56-project-a": phase59_56ProjectASecret,
                "phase59-56-project-b": phase59_56ProjectBSecret
              }),
              NEXUS_QUOTA_CALLER_POLICIES: JSON.stringify({
                primary: ["reserve", "settle", "markUncertain", "expireReservations", "renewReservation", "reconcileUncertain", "snapshot", "recordTelemetry", "recordSecondaryLimit"],
                secondary: ["reserve", "settle", "markUncertain", "renewReservation", "recordTelemetry", "recordSecondaryLimit"],
                shadow: ["reserve", "settle", "markUncertain", "renewReservation", "recordTelemetry", "recordSecondaryLimit"],
                "shadow-secondary": ["reserve", "settle", "markUncertain", "renewReservation", "recordTelemetry", "recordSecondaryLimit"],
                "phase59-56-project-a": ["reserve", "settle", "markUncertain", "renewReservation", "recordTelemetry", "recordSecondaryLimit"],
                "phase59-56-project-b": ["reserve", "settle", "markUncertain", "renewReservation", "recordTelemetry", "recordSecondaryLimit"]
              }),
              NEXUS_QUOTA_BUCKET_POLICIES: JSON.stringify({
                core: {safetyReserveUnits: 5, recoveryReserveUnits: 5, maxTelemetryAgeSeconds: 300},
                search: {safetyReserveUnits: 5, recoveryReserveUnits: 5, maxTelemetryAgeSeconds: 300},
                code_search: {safetyReserveUnits: 5, recoveryReserveUnits: 5, maxTelemetryAgeSeconds: 300},
                graphql: {safetyReserveUnits: 5, recoveryReserveUnits: 5, maxTelemetryAgeSeconds: 300}
              }),
              NEXUS_QUOTA_OPERATION_COSTS: JSON.stringify({
                "github.rest.repositories.get.v1": {core: 1},
                core10: {core: 10},
                multi: {core: 10, search: 5},
                core20_search5: {core: 20, search: 5},
                core10_search3: {core: 10, search: 3},
                core10_search2: {core: 10, search: 2},
                core7: {core: 7},
                core9: {core: 9},
                core5: {core: 5},
                core1: {core: 1}
              })
            },
            durableObjects: {
              QUOTA_LEDGER: {
                className: "LegacyQuotaLedgerDO",
                scriptName: "p10cr-quota-ledger-host",
                useSQLite: true
              }
            }
          },
          {
            name: "p10cr-pinned-quota-ledger-host",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./quota-ledger-host.mjs" },
              { type: "ESModule", path: "./quota-ledger-do.mjs" },
              { type: "ESModule", path: "./github-actions-oidc.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_INSTALLATION_SCOPE: "github-app-installation:p10cr-test",
              NEXUS_QUOTA_LEDGER_WINDOW_ID: "github-rate-limit-ledger",
              NEXUS_GITHUB_OIDC_ENABLED: "true",
              NEXUS_GITHUB_OIDC_AUDIENCE: "nexus-p10cr-quota-ledger",
              NEXUS_GITHUB_OIDC_MAX_TOKEN_AGE_SECONDS: "300",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_OIDC_JWKS_JSON: JSON.stringify({keys:[{"kty":"RSA","use":"sig","alg":"RS256","kid":"p59-78-test-key-1","n":"yLo9Ddk32UHtZIyo25qWR2jzwO76LZtKAvtH-Q1d-OKci0BuIPSGcftAQR8fWolMyhZ38_0RhayXVjiokUAy96MeiEmc9muYrb_2jhv-DHnKekexnpCvHbm1nm05hT_nKSGYEjzh2dJajW2t4fvrc5Fz55dS1oA5dZ7ZCwYMEDgStm2ggJyswYSL6HOH8pi2OSD3xSuebiHOGSGf5uIuz7IzINxIq93DVYIsh8jXmiYbfUI2O_Iy9g7Ex4TBeicA-d7MyDPf9scvZ_Fgy8HGlpS7YYC-dGpGiqwqHqfC4mnLB73jIiWdZpaKQcUK8N8XT-P7y3cE7-o2be3gVhSP5w","e":"AQAB"}]}),
              NEXUS_GITHUB_OIDC_REPOSITORIES_JSON: JSON.stringify({"fixture-a/repo":{"repositoryId":"1001","owner":"fixture-a","ownerId":"501","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-b/repo":{"repositoryId":"1002","owner":"fixture-b","ownerId":"502","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-b/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-c/repo":{"repositoryId":"1003","owner":"fixture-c","ownerId":"503","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-c/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-d/repo":{"repositoryId":"1004","owner":"fixture-d","ownerId":"504","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-d/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-e/repo":{"repositoryId":"1005","owner":"fixture-e","ownerId":"505","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-e/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-f/repo":{"repositoryId":"1006","owner":"fixture-f","ownerId":"506","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-f/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"manish91082-coder/nexus-autonomous-cloud-work-engine":{"repositoryId":"1454085952","owner":"manish91082-coder","ownerId":"283637475","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]}}),
              NEXUS_QUOTA_CALLER_KEYS: JSON.stringify({
                primary: primaryTestSecret,
                secondary: pinnedSecondaryTestSecret,
                "p10cr-cap-test": p10crCapTestSecret,
                "synthetic-project-b": syntheticProjectBSecret,
                "synthetic-project-c": syntheticProjectCSecret,
                "synthetic-concurrent": syntheticConcurrentSecret,
                "phase59-56-project-a": phase59_56ProjectASecret,
                "phase59-56-project-b": phase59_56ProjectBSecret,
              }),
              NEXUS_QUOTA_CALLER_POLICIES: JSON.stringify({
                primary: {
                  actions: ["reserve","settle","markUncertain","expireReservations","renewReservation","reconcileUncertain","snapshot","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                secondary: {
                  actions: ["reserve","settle","markUncertain","renewReservation","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                "p10cr-cap-test": {
                  actions: ["reserve","settle","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR-CAP-TEST",
                  repositories: ["fixture-e/repo"],
                  taskIds: ["P59-003"]
                },
                "synthetic-project-b": {
                  actions: ["reserve","markUncertain","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-project-c": {
                  actions: ["reserve"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-OVERFLOW",
                  repositories: ["fixture-d/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-concurrent": {
                  actions: ["reserve","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-CONCURRENT",
                  repositories: ["fixture-f/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "phase59-56-project-a": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo"],
                  taskIds: ["P59-003","TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
                "phase59-56-project-b": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
              }),
              NEXUS_QUOTA_BUCKET_POLICIES: JSON.stringify({
                core: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                graphql: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                integration_manifest: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                code_search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300}
              }),
              NEXUS_QUOTA_PROJECT_POLICIES: JSON.stringify({
                P10CR: {maxUnitsByBucket:{core:1000,search:1000,graphql:1000,integration_manifest:1000,code_search:1000}},
                "P10CR-CAP-TEST": {maxUnitsByBucket:{graphql:12}},
                "SYNTHETIC-READONLY": {maxUnitsByBucket:{core:1000,graphql:10}},
                "SYNTHETIC-OVERFLOW": {maxUnitsByBucket:{graphql:100}},
                "SYNTHETIC-CONCURRENT": {maxUnitsByBucket:{integration_manifest:3}}
              }),
              NEXUS_QUOTA_OPERATION_COSTS: JSON.stringify({
                "github.rest.repositories.get.v1":{core:1},
                core10:{core:10},
                core3:{core:3},
                core1:{core:1},
                search10:{search:10},
                codeSearch10:{code_search:10},
                search1:{search:1},
                graphql10:{graphql:10},
                graphql3:{graphql:3},
                graphql1:{graphql:1},
                integration1:{integration_manifest:1}
              })
            },
            durableObjects: {
              PINNED_QUOTA_LEDGER: pinnedQuotaNamespace
            }
          },
          {
            name: "p10cr-pinned-quota-ledger-host-59-56",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./quota-ledger-host.mjs" },
              { type: "ESModule", path: "./quota-ledger-do.mjs" },
              { type: "ESModule", path: "./github-actions-oidc.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_INSTALLATION_SCOPE: "github-app-installation:p10cr-test",
              NEXUS_QUOTA_LEDGER_WINDOW_ID: "phase59-56-test-window",
              NEXUS_GITHUB_OIDC_ENABLED: "true",
              NEXUS_GITHUB_OIDC_AUDIENCE: "nexus-p10cr-quota-ledger",
              NEXUS_GITHUB_OIDC_MAX_TOKEN_AGE_SECONDS: "300",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_OIDC_JWKS_JSON: JSON.stringify({keys:[{"kty":"RSA","use":"sig","alg":"RS256","kid":"p59-78-test-key-1","n":"yLo9Ddk32UHtZIyo25qWR2jzwO76LZtKAvtH-Q1d-OKci0BuIPSGcftAQR8fWolMyhZ38_0RhayXVjiokUAy96MeiEmc9muYrb_2jhv-DHnKekexnpCvHbm1nm05hT_nKSGYEjzh2dJajW2t4fvrc5Fz55dS1oA5dZ7ZCwYMEDgStm2ggJyswYSL6HOH8pi2OSD3xSuebiHOGSGf5uIuz7IzINxIq93DVYIsh8jXmiYbfUI2O_Iy9g7Ex4TBeicA-d7MyDPf9scvZ_Fgy8HGlpS7YYC-dGpGiqwqHqfC4mnLB73jIiWdZpaKQcUK8N8XT-P7y3cE7-o2be3gVhSP5w","e":"AQAB"}]}),
              NEXUS_GITHUB_OIDC_REPOSITORIES_JSON: JSON.stringify({"fixture-a/repo":{"repositoryId":"1001","owner":"fixture-a","ownerId":"501","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-b/repo":{"repositoryId":"1002","owner":"fixture-b","ownerId":"502","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-b/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-c/repo":{"repositoryId":"1003","owner":"fixture-c","ownerId":"503","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-c/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-d/repo":{"repositoryId":"1004","owner":"fixture-d","ownerId":"504","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-d/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-e/repo":{"repositoryId":"1005","owner":"fixture-e","ownerId":"505","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-e/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-f/repo":{"repositoryId":"1006","owner":"fixture-f","ownerId":"506","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-f/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"manish91082-coder/nexus-autonomous-cloud-work-engine":{"repositoryId":"1454085952","owner":"manish91082-coder","ownerId":"283637475","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]}}),
              NEXUS_QUOTA_CALLER_KEYS: JSON.stringify({
                primary: primaryTestSecret,
                secondary: pinnedSecondaryTestSecret,
                "p10cr-cap-test": p10crCapTestSecret,
                "synthetic-project-b": syntheticProjectBSecret,
                "synthetic-project-c": syntheticProjectCSecret,
                "synthetic-concurrent": syntheticConcurrentSecret,
                "phase59-56-project-a": phase59_56ProjectASecret,
                "phase59-56-project-b": phase59_56ProjectBSecret,
              }),
              NEXUS_QUOTA_CALLER_POLICIES: JSON.stringify({
                primary: {
                  actions: ["reserve","settle","markUncertain","expireReservations","renewReservation","reconcileUncertain","snapshot","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                secondary: {
                  actions: ["reserve","settle","markUncertain","renewReservation","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                "p10cr-cap-test": {
                  actions: ["reserve","settle","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR-CAP-TEST",
                  repositories: ["fixture-e/repo"],
                  taskIds: ["P59-003"]
                },
                "synthetic-project-b": {
                  actions: ["reserve","markUncertain","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-project-c": {
                  actions: ["reserve"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-OVERFLOW",
                  repositories: ["fixture-d/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-concurrent": {
                  actions: ["reserve","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-CONCURRENT",
                  repositories: ["fixture-f/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "phase59-56-project-a": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo"],
                  taskIds: ["P59-003","TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
                "phase59-56-project-b": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
              }),
              NEXUS_QUOTA_BUCKET_POLICIES: JSON.stringify({
                core: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                graphql: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                integration_manifest: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                code_search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300}
              }),
              NEXUS_QUOTA_PROJECT_POLICIES: JSON.stringify({
                P10CR: {maxUnitsByBucket:{core:1000,search:1000,graphql:1000,integration_manifest:1000,code_search:1000}},
                "P10CR-CAP-TEST": {maxUnitsByBucket:{graphql:12}},
                "SYNTHETIC-READONLY": {maxUnitsByBucket:{core:1000,graphql:10}},
                "SYNTHETIC-OVERFLOW": {maxUnitsByBucket:{graphql:100}},
                "SYNTHETIC-CONCURRENT": {maxUnitsByBucket:{integration_manifest:3}}
              }),
              NEXUS_QUOTA_OPERATION_COSTS: JSON.stringify({
                "github.rest.repositories.get.v1":{core:1},
                core10:{core:10},
                core3:{core:3},
                core1:{core:1},
                search10:{search:10},
                codeSearch10:{code_search:10},
                search1:{search:1},
                graphql10:{graphql:10},
                graphql3:{graphql:3},
                graphql1:{graphql:1},
                integration1:{integration_manifest:1}
              })
            },
            durableObjects: {
              PINNED_QUOTA_LEDGER: pinnedQuotaNamespace59_56
            }
          },
          {
            name: "p10cr-pinned-quota-ledger-host-59-56-reset",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./quota-ledger-host.mjs" },
              { type: "ESModule", path: "./quota-ledger-do.mjs" },
              { type: "ESModule", path: "./github-actions-oidc.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_INSTALLATION_SCOPE: "github-app-installation:p10cr-test",
              NEXUS_QUOTA_LEDGER_WINDOW_ID: "phase59-56-reset-window",
              NEXUS_GITHUB_OIDC_ENABLED: "true",
              NEXUS_GITHUB_OIDC_AUDIENCE: "nexus-p10cr-quota-ledger",
              NEXUS_GITHUB_OIDC_MAX_TOKEN_AGE_SECONDS: "300",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_OIDC_JWKS_JSON: JSON.stringify({keys:[{"kty":"RSA","use":"sig","alg":"RS256","kid":"p59-78-test-key-1","n":"yLo9Ddk32UHtZIyo25qWR2jzwO76LZtKAvtH-Q1d-OKci0BuIPSGcftAQR8fWolMyhZ38_0RhayXVjiokUAy96MeiEmc9muYrb_2jhv-DHnKekexnpCvHbm1nm05hT_nKSGYEjzh2dJajW2t4fvrc5Fz55dS1oA5dZ7ZCwYMEDgStm2ggJyswYSL6HOH8pi2OSD3xSuebiHOGSGf5uIuz7IzINxIq93DVYIsh8jXmiYbfUI2O_Iy9g7Ex4TBeicA-d7MyDPf9scvZ_Fgy8HGlpS7YYC-dGpGiqwqHqfC4mnLB73jIiWdZpaKQcUK8N8XT-P7y3cE7-o2be3gVhSP5w","e":"AQAB"}]}),
              NEXUS_GITHUB_OIDC_REPOSITORIES_JSON: JSON.stringify({"fixture-a/repo":{"repositoryId":"1001","owner":"fixture-a","ownerId":"501","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-a/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-b/repo":{"repositoryId":"1002","owner":"fixture-b","ownerId":"502","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-b/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-c/repo":{"repositoryId":"1003","owner":"fixture-c","ownerId":"503","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-c/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-d/repo":{"repositoryId":"1004","owner":"fixture-d","ownerId":"504","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-d/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-e/repo":{"repositoryId":"1005","owner":"fixture-e","ownerId":"505","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-e/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"fixture-f/repo":{"repositoryId":"1006","owner":"fixture-f","ownerId":"506","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["fixture-f/repo/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]},"manish91082-coder/nexus-autonomous-cloud-work-engine":{"repositoryId":"1454085952","owner":"manish91082-coder","ownerId":"283637475","workflowShas":["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"],"workflowRefs":["manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/mission-autonomous-worker.yml@refs/heads/master"],"refs":["refs/heads/master"],"events":["schedule","push","workflow_dispatch"],"runnerEnvironments":["github-hosted"]}}),
              NEXUS_QUOTA_CALLER_KEYS: JSON.stringify({
                primary: primaryTestSecret,
                secondary: pinnedSecondaryTestSecret,
                "p10cr-cap-test": p10crCapTestSecret,
                "synthetic-project-b": syntheticProjectBSecret,
                "synthetic-project-c": syntheticProjectCSecret,
                "synthetic-concurrent": syntheticConcurrentSecret,
                "phase59-56-project-a": phase59_56ProjectASecret,
                "phase59-56-project-b": phase59_56ProjectBSecret,
              }),
              NEXUS_QUOTA_CALLER_POLICIES: JSON.stringify({
                primary: {
                  actions: ["reserve","settle","markUncertain","expireReservations","renewReservation","reconcileUncertain","snapshot","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                secondary: {
                  actions: ["reserve","settle","markUncertain","renewReservation","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo","fixture-b/repo"],
                  taskIds: ["P59-003"]
                },
                "p10cr-cap-test": {
                  actions: ["reserve","settle","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR-CAP-TEST",
                  repositories: ["fixture-e/repo"],
                  taskIds: ["P59-003"]
                },
                "synthetic-project-b": {
                  actions: ["reserve","markUncertain","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-project-c": {
                  actions: ["reserve"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-OVERFLOW",
                  repositories: ["fixture-d/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "synthetic-concurrent": {
                  actions: ["reserve","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-CONCURRENT",
                  repositories: ["fixture-f/repo"],
                  taskIds: ["TEST-ONLY"]
                },
                "phase59-56-project-a": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "P10CR",
                  repositories: ["fixture-a/repo"],
                  taskIds: ["P59-003","TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
                "phase59-56-project-b": {
                  actions: ["reserve","settle","markUncertain","renewReservation","recordTelemetry","recordSecondaryLimit","snapshot"],
                  installationScope: "github-app-installation:p10cr-test",
                  projectId: "SYNTHETIC-READONLY",
                  repositories: ["fixture-c/repo"],
                  taskIds: ["TEST-01","TEST-02","TEST-03","TEST-04","TEST-05","TEST-06","TEST-07","TEST-08","TEST-09","TEST-10","TEST-11","TEST-12","TEST-13","TEST-14","TEST-15","TEST-16"]
                },
              }),
              NEXUS_QUOTA_BUCKET_POLICIES: JSON.stringify({
                core: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                graphql: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                integration_manifest: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300},
                code_search: {safetyReserveUnits:5,recoveryReserveUnits:5,globalProtectedReserveUnits:10,maxTelemetryAgeSeconds:300}
              }),
              NEXUS_QUOTA_PROJECT_POLICIES: JSON.stringify({
                P10CR: {maxUnitsByBucket:{core:1000,search:1000,graphql:1000,integration_manifest:1000,code_search:1000}},
                "P10CR-CAP-TEST": {maxUnitsByBucket:{graphql:12}},
                "SYNTHETIC-READONLY": {maxUnitsByBucket:{core:1000,graphql:10}},
                "SYNTHETIC-OVERFLOW": {maxUnitsByBucket:{graphql:100}},
                "SYNTHETIC-CONCURRENT": {maxUnitsByBucket:{integration_manifest:3}}
              }),
              NEXUS_QUOTA_OPERATION_COSTS: JSON.stringify({
                "github.rest.repositories.get.v1":{core:1},
                core10:{core:10},
                core3:{core:3},
                core1:{core:1},
                search10:{search:10},
                codeSearch10:{code_search:10},
                search1:{search:1},
                graphql10:{graphql:10},
                graphql3:{graphql:3},
                graphql1:{graphql:1},
                integration1:{integration_manifest:1}
              })
            },
            durableObjects: {
              PINNED_QUOTA_LEDGER: pinnedQuotaNamespace59_56Reset
            }
          },
          {
            name: "p10cr-pinned-secondary-caller",
            modules: [
              { type: "ESModule", path: "./second-caller.mjs" },
              { type: "ESModule", path: "./quota-auth-test-helper.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_CALLER_ID: "secondary",
              NEXUS_QUOTA_CALLER_SECRET: pinnedSecondaryTestSecret
            },
            durableObjects: {
              PINNED_QUOTA_LEDGER: pinnedQuotaNamespace
            }
          },
          {
            name: "p10cr-secondary-caller",
            modules: [
              { type: "ESModule", path: "./second-caller.mjs" },
              { type: "ESModule", path: "./quota-auth-test-helper.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_CALLER_ID: "secondary",
              NEXUS_QUOTA_CALLER_SECRET: secondaryTestSecret
            },
            durableObjects: {
              QUOTA_LEDGER: sharedQuotaNamespace
            }
          },

          {
            name: "p10cr-read-only-shadow-worker",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-read-only-swarm-worker.test-fixture.mjs" },
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-client.test-fixture.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "shadow",
              NEXUS_QUOTA_CALLER_SECRET: shadowWorkerTestSecret,
              NEXUS_QUOTA_CREDENTIAL_SCOPE: "github-app-installation:shadow-test-45a",
              NEXUS_SWARM_WORKER_ID: "p10cr-read-only-shadow-worker-primary",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2"
            },
            durableObjects: {
              QUOTA_LEDGER: sharedQuotaNamespace
            }
          },
          {
            name: "p10cr-read-only-shadow-worker-phase-59-44",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-read-only-swarm-worker.test-fixture.mjs" },
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-client.test-fixture.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "shadow",
              NEXUS_QUOTA_CALLER_SECRET: shadowWorkerTestSecret,
              NEXUS_QUOTA_CREDENTIAL_SCOPE: "github-app-installation:shadow-test-44",
              NEXUS_SWARM_WORKER_ID: "p10cr-read-only-shadow-worker-phase-59-44",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2"
            },
            durableObjects: {
              QUOTA_LEDGER: sharedQuotaNamespace
            }
          },
          {
            name: "p10cr-read-only-shadow-worker-secondary",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-read-only-swarm-worker.test-fixture.mjs" },
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-client.test-fixture.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "shadow-secondary",
              NEXUS_QUOTA_CALLER_SECRET: shadowWorkerSecondaryTestSecret,
              NEXUS_QUOTA_CREDENTIAL_SCOPE: "github-app-installation:shadow-test-45a",
              NEXUS_SWARM_WORKER_ID: "p10cr-read-only-shadow-worker-secondary",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2"
            },
            durableObjects: {
              QUOTA_LEDGER: sharedQuotaNamespace
            }
          },
          {
            name: "p10cr-read-only-shadow-worker-phase-59-46-primary",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-read-only-swarm-worker.test-fixture.mjs" },
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-client.test-fixture.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "shadow",
              NEXUS_QUOTA_CALLER_SECRET: shadowWorkerTestSecret,
              NEXUS_QUOTA_CREDENTIAL_SCOPE: "github-app-installation:shadow-test-46",
              NEXUS_SWARM_WORKER_ID: "p10cr-read-only-shadow-worker-phase-59-46-primary",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2"
            },
            durableObjects: { QUOTA_LEDGER: sharedQuotaNamespace }
          },
          {
            name: "p10cr-read-only-shadow-worker-phase-59-46-secondary",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./worker-tests/legacy-read-only-swarm-worker.test-fixture.mjs" },
              { type: "ESModule", path: "./worker-tests/legacy-quota-ledger-client.test-fixture.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "shadow-secondary",
              NEXUS_QUOTA_CALLER_SECRET: shadowWorkerSecondaryTestSecret,
              NEXUS_QUOTA_CREDENTIAL_SCOPE: "github-app-installation:shadow-test-46",
              NEXUS_SWARM_WORKER_ID: "p10cr-read-only-shadow-worker-phase-59-46-secondary",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2"
            },
            durableObjects: { QUOTA_LEDGER: sharedQuotaNamespace }
          },

          {
            name: "p10cr-phase59-56-project-a",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./cross-repository-quota-worker.mjs" },
              { type: "ESModule", path: "./quota-ledger-client.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_GITHUB_OIDC_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "phase59-56-project-a",
              NEXUS_QUOTA_CALLER_SECRET: phase59_56ProjectASecret,
              NEXUS_QUOTA_INSTALLATION_SCOPE: "github-app-installation:p10cr-test",
              NEXUS_QUOTA_LEDGER_WINDOW_ID: "phase59-56-test-window",
              NEXUS_QUOTA_PROJECT_ID: "P10CR",
              NEXUS_SWARM_WORKER_ID: "p59-56-worker-project-a",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_SHADOW_PROJECT_ID: "P10CR",
              NEXUS_SHADOW_REPOSITORY: "fixture-a/repo",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2"
            },
            durableObjects: { PINNED_QUOTA_LEDGER: pinnedQuotaNamespace59_56 }
          },
          {
            name: "p10cr-phase59-56-project-b",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./cross-repository-quota-worker.mjs" },
              { type: "ESModule", path: "./quota-ledger-client.mjs" },
              { type: "ESModule", path: "./quota-ledger-contract.mjs" },
              { type: "ESModule", path: "./github-quota-telemetry.mjs" },
              { type: "ESModule", path: "./github-operation-registry.mjs" },
              { type: "ESModule", path: "./github-secondary-rate-limit.mjs" }
            ],
            bindings: {
              NEXUS_QUOTA_STORE_ENABLED: "true",
              NEXUS_GITHUB_OIDC_ENABLED: "true",
              NEXUS_QUOTA_CALLER_ID: "phase59-56-project-b",
              NEXUS_QUOTA_CALLER_SECRET: phase59_56ProjectBSecret,
              NEXUS_QUOTA_INSTALLATION_SCOPE: "github-app-installation:p10cr-test",
              NEXUS_QUOTA_LEDGER_WINDOW_ID: "phase59-56-test-window",
              NEXUS_QUOTA_PROJECT_ID: "SYNTHETIC-READONLY",
              NEXUS_SWARM_WORKER_ID: "p59-56-worker-project-b",
              NEXUS_SWARM_MODE: "SHADOW",
              NEXUS_SWARM_SHADOW_RESET_AT: "4102444800",
              NEXUS_SHADOW_PROJECT_ID: "SYNTHETIC-READONLY",
              NEXUS_SHADOW_REPOSITORY: "fixture-c/repo",
              NEXUS_GITHUB_REST_ENDPOINT_POINTS_PER_MINUTE: "2",
              NEXUS_GITHUB_SECONDARY_MAX_IN_FLIGHT: "2"
            },
            durableObjects: { PINNED_QUOTA_LEDGER: pinnedQuotaNamespace59_56 }
          },
          {
            name: "p10cr-platform-budget-host",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./platform-budget-host.mjs" },
              { type: "ESModule", path: "./platform-budget-do.mjs" }
            ],
            bindings: {
              NEXUS_PLATFORM_BUDGET_ENABLED: "true",
              NEXUS_PLATFORM_BUDGET_TEST_MODE: "true",
              NEXUS_PLATFORM_BUDGET_CALLER_KEYS: JSON.stringify({ dispatcher: platformDispatcherSecret }),
              NEXUS_PLATFORM_BUDGET_CALLER_POLICIES: JSON.stringify({ dispatcher: ["reserve", "heartbeat", "settle", "snapshot"] })
            },
            durableObjects: { PLATFORM_BUDGET: sharedPlatformBudgetNamespace }
          },
          {
            name: "p10cr-mission-dispatcher-shadow",
            rootPath: "../",
            modules: [
              { type: "ESModule", path: "./mission-dispatcher-shadow-worker.mjs" },
              { type: "ESModule", path: "./mission-dispatcher-shadow.mjs" },
              { type: "ESModule", path: "./specialist-graph.mjs" },
              { type: "ESModule", path: "./swarm-run-rpc-client.mjs" },
              { type: "ESModule", path: "./platform-budget-rpc-client.mjs" },
              { type: "ESModule", path: "./github-actions-oidc.mjs" }
            ],
            bindings: {
              NEXUS_MISSION_SHADOW_ENABLED: "true",
              NEXUS_SHADOW_TEST_MODE: "true",
              NEXUS_SHADOW_OIDC_TEST_BYPASS: "true",
              NEXUS_DISPATCHER_INGRESS_SECRET: dispatcherIngressSecret,
              NEXUS_SWARM_RUN_CALLER_ID: "dispatcher",
              NEXUS_SWARM_RUN_CALLER_SECRET: swarmDispatcherSecret,
              NEXUS_PLATFORM_BUDGET_ENABLED: "true",
              NEXUS_PLATFORM_BUDGET_CALLER_ID: "dispatcher",
              NEXUS_PLATFORM_BUDGET_CALLER_SECRET: platformDispatcherSecret,
              NEXUS_SHADOW_WORKER_ID: "p10cr-mission-dispatcher"
            },
            durableObjects: { SWARM_RUNS: sharedSwarmRunNamespace, PLATFORM_BUDGET: sharedPlatformBudgetNamespace }
          },
        ]
      }
    })
  ],
  test: {
    include: ["./quota-ledger-runtime.test.mjs", "./quota-ledger-installation-pinned.test.mjs", "./swarm-run-ledger-runtime.test.mjs", "./phase59-56-cross-repository-global-quota.test.mjs", "./mission-dispatcher-runtime.test.mjs"],
    testTimeout: 60000,
    hookTimeout: 60000
  }
});
