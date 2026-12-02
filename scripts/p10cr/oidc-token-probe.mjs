import { readUntrustedGitHubActionsClaims,requestGitHubActionsOidcToken } from "../../cloud/swarm/github-actions-oidc-client.mjs";
function requireEnv(name){const value=process.env[name];if(typeof value!=="string"||value.length===0)
 throw new Error("OIDC_PROBE_ENVIRONMENT_MISSING:"+name);return value;}
if(process.env.NEXUS_GITHUB_OIDC_PROBE_ENABLED!=="true"){console.log("OIDC_PROBE_DISABLED");process.exit(0);}
const audience=requireEnv("NEXUS_GITHUB_OIDC_AUDIENCE");
const token=await requestGitHubActionsOidcToken({requestUrl:requireEnv("ACTIONS_ID_TOKEN_REQUEST_URL"),
 requestToken:requireEnv("ACTIONS_ID_TOKEN_REQUEST_TOKEN"),audience});
const claims=readUntrustedGitHubActionsClaims(token);
const repository=requireEnv("GITHUB_REPOSITORY"),ref=requireEnv("GITHUB_REF"),sha=requireEnv("GITHUB_SHA").toLowerCase();
const workflowRef=`${repository}/.github/workflows/phase59-78b-pinned-quota-client.yml@${ref}`;
const checks=[claims.runner_environment==="github-hosted",claims.repository===repository,
 String(claims.repository_id)===requireEnv("GITHUB_REPOSITORY_ID"),claims.ref===ref,claims.workflow_ref===workflowRef,
 claims.workflow_sha===sha,claims.sha===sha,claims.event_name===requireEnv("GITHUB_EVENT_NAME"),
 claims.run_id===requireEnv("GITHUB_RUN_ID"),claims.run_attempt===requireEnv("GITHUB_RUN_ATTEMPT"),
 claims.sub===`repo:${repository}:ref:${ref}`];
if(checks.some(ok=>!ok))throw new Error("OIDC_PROBE_CLAIM_MISMATCH");
console.log("OIDC_TOKEN_PROBE_OK; token_not_logged_or_persisted=true; runner_environment=github-hosted");
