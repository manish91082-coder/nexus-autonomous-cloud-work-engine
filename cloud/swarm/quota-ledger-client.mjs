/**
 * Phase 59.41 — fail-closed provider request lifecycle client.
 *
 * This client is deliberately single-attempt: it reserves before a GitHub
 * request, links response-header telemetry to that reservation, and settles
 * conservatively. It never retries a provider request automatically.
 */
import { quotaLedgerObjectName } from "./quota-ledger-contract.mjs";
import { parseGitHubRateLimitHeaders } from "./github-quota-telemetry.mjs";
import { resolveGitHubOperation } from "./github-operation-registry.mjs";
import { classifyGitHubRateLimitResponse } from "./github-secondary-rate-limit.mjs";

const encoder = new TextEncoder();

/** Routing-only OIDC claim decoder. QuotaLedgerDO performs all signature and policy verification. */
function readUntrustedGitHubActionsClaims(token) {
  if (typeof token !== "string" || token.length < 128 || token.length > 16384) throw new TypeError("OIDC_TOKEN_MISSING_OR_INVALID");
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some(part => !part)) throw new TypeError("OIDC_JWT_SHAPE_INVALID");
  const value = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/]+$/.test(value)) throw new TypeError("OIDC_JWT_PAYLOAD_INVALID");
  let claims;
  try {
    const padded = value + "=".repeat((4 - value.length % 4) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    claims = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new TypeError("OIDC_JWT_PAYLOAD_INVALID");
  }
  const audiences = Array.isArray(claims?.aud) ? claims.aud : [claims?.aud];
  const validRun = value => typeof value === "string" && /^\d{1,20}$/.test(value);
  const validSha = value => typeof value === "string" && /^[a-f0-9]{40}$/i.test(value);
  if (!claims || typeof claims !== "object" || Array.isArray(claims)
    || claims.iss !== "https://token.actions.githubusercontent.com"
    || !audiences.some(value => typeof value === "string")
    || typeof claims.repository !== "string" || typeof claims.repository_id !== "string"
    || typeof claims.repository_owner !== "string" || typeof claims.repository_owner_id !== "string"
    || typeof claims.ref !== "string" || claims.ref_type !== "branch"
    || typeof claims.workflow_ref !== "string" || !validSha(claims.workflow_sha)
    || typeof claims.event_name !== "string" || typeof claims.sub !== "string"
    || !validRun(claims.run_id) || !validRun(claims.run_attempt) || !validSha(claims.sha)
    || typeof claims.runner_environment !== "string"
    || typeof claims.jti !== "string" || claims.jti.length < 8 || claims.jti.length > 256) {
    throw new TypeError("OIDC_JWT_CLAIMS_INVALID");
  }
  return {
    repository: claims.repository, run_id: claims.run_id, run_attempt: claims.run_attempt,
    sha: claims.sha.toLowerCase(), ref: claims.ref, workflow_ref: claims.workflow_ref,
    workflow_sha: claims.workflow_sha.toLowerCase(), runner_environment: claims.runner_environment
  };
}

function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes) {
  let binary = "";
  for (const value of new Uint8Array(bytes)) binary += String.fromCharCode(value);
  return btoa(binary);
}

function requireText(value, field, max = 256) {
  if (typeof value !== "string" || value.length < 1 || value.length > max) {
    throw new TypeError(`invalid ${field}`);
  }
  return value;
}

function makeRequestId(value) {
  // A caller-supplied durable id is mandatory: generating a new UUID per retry
  // would defeat duplicate suppression after a worker crash.
  const id = requireText(value, "requestId", 128);
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(id)) throw new TypeError("requestId contains unsafe characters");
  return id;
}

async function signedRpcRequest({ callerId, secret, action, input, nowEpoch, nonce, githubOidcToken }) {
  if (typeof githubOidcToken !== "string" || githubOidcToken.length < 128 || githubOidcToken.length > 16384) throw new TypeError("githubOidcToken is required");
  const body=JSON.stringify({action,input}),bodyBytes=encoder.encode(body);
  const bodyHash=bytesToHex(await crypto.subtle.digest("SHA-256",bodyBytes));
  const tokenHash=bytesToHex(await crypto.subtle.digest("SHA-256",encoder.encode(githubOidcToken)));
  const timestamp=String(nowEpoch),method="POST",path="/rpc";
  const canonical=[callerId,timestamp,nonce,method,path,bodyHash,tokenHash].join("\n");
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,encoder.encode(canonical));
  return new Request("https://quota-ledger.internal/rpc",{method,headers:{
    "content-type":"application/json","x-nexus-caller-id":callerId,"x-nexus-timestamp":timestamp,
    "x-nexus-nonce":nonce,"x-nexus-signature":bytesToBase64(signature),
    "x-nexus-github-oidc-token":githubOidcToken
  },body});
}

async function ledgerCall(env,action,input,options={}){
 if(env?.NEXUS_QUOTA_STORE_ENABLED!=="true")return {httpStatus:503,body:{status:"WAITING_FOR_QUOTA",reason:"QUOTA_STORE_DISABLED"}};
 if(env?.NEXUS_GITHUB_OIDC_ENABLED!=="true")return {httpStatus:503,body:{status:"WAITING_FOR_OWNER_CONFIGURATION",reason:"GITHUB_OIDC_DISABLED"}};
 const binding=env?.PINNED_QUOTA_LEDGER;
 if(!binding||typeof binding.idFromName!=="function"||typeof binding.get!=="function")
  return {httpStatus:503,body:{status:"WAITING_FOR_OWNER_CONFIGURATION",reason:"PINNED_QUOTA_LEDGER_BINDING_MISSING"}};
 const credentialScope=env?.NEXUS_QUOTA_INSTALLATION_SCOPE,windowId=env?.NEXUS_QUOTA_LEDGER_WINDOW_ID,projectId=env?.NEXUS_QUOTA_PROJECT_ID;
 if(typeof credentialScope!=="string"||credentialScope.length<8||credentialScope.length>256
  ||typeof windowId!=="string"||windowId.length<1||windowId.length>256
  ||typeof projectId!=="string"||!/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(projectId))
  return {httpStatus:503,body:{status:"WAITING_FOR_OWNER_CONFIGURATION",reason:"PINNED_QUOTA_IDENTITY_NOT_CONFIGURED"}};
 if(input.credentialScope!==undefined&&input.credentialScope!==credentialScope)return {httpStatus:403,body:{status:"REJECTED",reason:"INSTALLATION_SCOPE_MISMATCH"}};
 if(input.windowId!==undefined&&input.windowId!==windowId)return {httpStatus:403,body:{status:"REJECTED",reason:"LEDGER_WINDOW_MISMATCH"}};
 if(input.projectId!==undefined&&input.projectId!==projectId)return {httpStatus:403,body:{status:"REJECTED",reason:"PROJECT_ID_MISMATCH"}};
 const githubOidcToken=options.githubOidcToken;
 if(typeof githubOidcToken!=="string"||githubOidcToken.length<128||githubOidcToken.length>16384)
  return {httpStatus:503,body:{status:"WAITING_FOR_OWNER_CONFIGURATION",reason:"GITHUB_OIDC_TOKEN_REQUIRED"}};
 let claims;try{claims=readUntrustedGitHubActionsClaims(githubOidcToken);}
 catch{return {httpStatus:401,body:{status:"REJECTED",reason:"GITHUB_OIDC_TOKEN_CLAIMS_INVALID"}};}
 if(claims.runner_environment!=="github-hosted")return {httpStatus:403,body:{status:"REJECTED",reason:"GITHUB_HOSTED_RUNNER_REQUIRED"}};
 const taskId=input.taskId;
 if(typeof taskId!=="string"||!/^[A-Za-z0-9._:-]{1,128}$/.test(taskId))return {httpStatus:403,body:{status:"REJECTED",reason:"TASK_ATTRIBUTION_REQUIRED"}};
 const attestedFields={repository:claims.repository,workflowRunId:claims.run_id,workflowRunAttempt:claims.run_attempt,
  commitSha:claims.sha,ref:claims.ref,workflowRef:claims.workflow_ref,workflowSha:claims.workflow_sha,
  runnerEnvironment:claims.runner_environment};
 for(const [field,value] of Object.entries(attestedFields))if(input[field]!==undefined&&input[field]!==value)
  return {httpStatus:403,body:{status:"REJECTED",reason:"CALLER_ATTRIBUTION_MISMATCH",field}};
 const attestedInput={...input,provider:"github",credentialScope,windowId,projectId,...attestedFields,taskId};
 const callerId=env?.NEXUS_QUOTA_CALLER_ID,secret=env?.NEXUS_QUOTA_CALLER_SECRET;
 if(typeof callerId!=="string"||!/^[A-Za-z0-9._-]{1,64}$/.test(callerId)||typeof secret!=="string"||secret.length<32||secret.length>512)
  return {httpStatus:503,body:{status:"WAITING_FOR_OWNER_CONFIGURATION",reason:"QUOTA_CALLER_CREDENTIALS_NOT_CONFIGURED"}};
 const nowEpoch=options.nowEpoch??Math.floor(Date.now()/1000),nonce=options.nonceFactory?options.nonceFactory():crypto.randomUUID();
 if(typeof nonce!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(nonce))return {httpStatus:503,body:{status:"WAITING_FOR_QUOTA",reason:"QUOTA_NONCE_INVALID"}};
 let request;try{request=await signedRpcRequest({callerId,secret,action,input:attestedInput,nowEpoch,nonce,githubOidcToken});}
 catch{return {httpStatus:503,body:{status:"WAITING_FOR_QUOTA",reason:"QUOTA_REQUEST_SIGNING_FAILED"}};}
 const name=quotaLedgerObjectName(attestedInput.provider,credentialScope,windowId),stub=binding.get(binding.idFromName(name));
 let response;try{response=await stub.fetch(request);}
 catch{return {httpStatus:503,body:{status:"WAITING_FOR_QUOTA",reason:"PINNED_QUOTA_LEDGER_UNAVAILABLE"}};}
 let body;try{body=await response.json();}catch{body={status:"REJECTED",reason:"QUOTA_LEDGER_INVALID_RESPONSE"};}
 return {httpStatus:response.status,body};
}

/**
 * Execute exactly one GitHub API request under a durable quota reservation.
 *
 * requestId must remain stable across caller retries. If the reservation was
 * already created, the duplicate is not re-issued to GitHub. Provider request
 * outcomes that cannot be conclusively accounted are moved to uncertain
 * budget, never released.
 */
export async function executeQuotaGuardedGitHubRequest({env,credentialScope,repository,taskId,githubOidcToken,operation,request,requestId,workerId,fetchImpl=fetch,nowEpoch,nonceFactory}){
 requireText(operation,"operation");requireText(workerId,"workerId");requireText(taskId,"taskId",128);
 if(!(request instanceof Request))throw new TypeError("request must be a Request");
 const url=new URL(request.url);
 if(url.protocol!=="https:"||url.hostname!=="api.github.com"||url.port!==""||url.username!==""||url.password!=="")
  throw new TypeError("quota-guarded requests must target https://api.github.com");
 const reviewed=await resolveGitHubOperation(request);
 if(!reviewed.allowed)throw new TypeError(`GitHub operation NO-GO: ${reviewed.reason}`);
 if(operation!==reviewed.operation)throw new TypeError("operation ID does not match the reviewed endpoint registry");
 const pinnedScope=env?.NEXUS_QUOTA_INSTALLATION_SCOPE,pinnedWindow=env?.NEXUS_QUOTA_LEDGER_WINDOW_ID;
 if(credentialScope!==undefined&&credentialScope!==pinnedScope)
  return {status:"NOT_SENT",reservationId:null,admission:{status:"REJECTED",reason:"INSTALLATION_SCOPE_MISMATCH"},response:null};
 const reservationId=`p10cr:${makeRequestId(requestId)}`;
 const base={provider:"github",credentialScope:pinnedScope,windowId:pinnedWindow,controlPlaneProvider:"cloudflare",
  reservationId,workerId,repository,operation:reviewed.operation,requestFingerprint:reviewed.requestFingerprint,taskId};
 const rpcOptions={nowEpoch,nonceFactory,githubOidcToken};
 const admission=await ledgerCall(env,"reserve",base,rpcOptions);
 if(admission.body?.status==="DUPLICATE_RESERVATION")return {status:"DUPLICATE_REQUEST_NOT_REPLAYED",reservationId,admission:admission.body,response:null};
 if(admission.httpStatus!==200||admission.body?.status!=="RESERVED")return {status:"NOT_SENT",reservationId,admission:admission.body,response:null};
 let response;
 try{response=await fetchImpl(request,{redirect:"manual"});}
 catch(error){const uncertain=await ledgerCall(env,"markUncertain",base,rpcOptions);
  return {status:"PROVIDER_OUTCOME_UNCERTAIN",reservationId,error:String(error?.message||error),accounting:uncertain.body,response:null};}
 let rateLimitMessage="";
 try{const responseBody=await response.clone().json();if(typeof responseBody?.message==="string")rateLimitMessage=responseBody.message;}catch{}
 const rateLimit=classifyGitHubRateLimitResponse({status:response.status,headers:response.headers,message:rateLimitMessage,nowEpoch:nowEpoch??Math.floor(Date.now()/1000)});
 if(rateLimit.rateLimited){
  const recorded=await ledgerCall(env,"recordSecondaryLimit",{...base,status:rateLimit.status,kind:rateLimit.kind,
   retryAfterSeconds:rateLimit.retryAfterSeconds,resetAtEpoch:rateLimit.resetAtEpoch,
   minimumWaitSeconds:rateLimit.minimumWaitSeconds,reason:rateLimit.reason},rpcOptions);
  if(recorded.httpStatus!==200||recorded.body?.status!=="SECONDARY_COOLDOWN_RECORDED"){
   const uncertain=await ledgerCall(env,"markUncertain",base,rpcOptions);
   return {status:"RESPONSE_RECEIVED_ACCOUNTING_UNCERTAIN",reservationId,
    error:recorded.body?.reason||recorded.body?.error?.message||"rate-limit cooldown was not persisted",accounting:uncertain.body,response};
  }
 }
 let telemetryResult=null;
 try{
  const telemetry=parseGitHubRateLimitHeaders({headers:response.headers,credentialScope:pinnedScope,
   observedAtEpoch:nowEpoch??Math.floor(Date.now()/1000),endpoint:`${request.method.toUpperCase()} ${url.pathname}`,
   method:request.method,status:response.status,requestId:response.headers.get("x-github-request-id")});
  telemetryResult=await ledgerCall(env,"recordTelemetry",{...base,telemetry},rpcOptions);
  if(telemetryResult.httpStatus!==200||telemetryResult.body?.status!=="RECORDED")
   throw new Error(telemetryResult.body?.reason||telemetryResult.body?.error?.message||"telemetry was not persisted");
 }catch(error){const uncertain=await ledgerCall(env,"markUncertain",base,rpcOptions);
  return {status:"RESPONSE_RECEIVED_ACCOUNTING_UNCERTAIN",reservationId,error:String(error?.message||error),
   telemetry:telemetryResult?.body??null,accounting:uncertain.body,response};}
 const actualByBucket=admission.body.reservedByBucket;
 let settled;
 try{settled=await ledgerCall(env,"settle",{...base,actualByBucket},rpcOptions);}
 catch(error){const uncertain=await ledgerCall(env,"markUncertain",base,rpcOptions);
  return {status:"RESPONSE_RECEIVED_ACCOUNTING_UNCERTAIN",reservationId,error:String(error?.message||error),
   telemetry:telemetryResult.body,accounting:{settlement:null,uncertainty:uncertain.body},response};}
 if(settled.httpStatus!==200||settled.body?.status!=="SETTLED"){
  const uncertain=await ledgerCall(env,"markUncertain",base,rpcOptions);
  return {status:"RESPONSE_RECEIVED_ACCOUNTING_UNCERTAIN",reservationId,telemetry:telemetryResult.body,
   accounting:{settlement:settled.body,uncertainty:uncertain.body},response};}
 return {status:"COMPLETED",reservationId,telemetry:telemetryResult.body,settlement:settled.body,response};
}

/** Renew a live reservation lease with the same attested workflow identity. */
export async function renewQuotaReservation({env,credentialScope,taskId,githubOidcToken,reservationId,workerId,heartbeatId,
 expectedLeaseVersion,extensionSeconds=120,nowEpoch,nonceFactory}){
 requireText(reservationId,"reservationId");requireText(workerId,"workerId");requireText(taskId,"taskId",128);requireText(heartbeatId,"heartbeatId",128);
 const result=await ledgerCall(env,"renewReservation",{provider:"github",credentialScope:credentialScope??env?.NEXUS_QUOTA_INSTALLATION_SCOPE,
  windowId:env?.NEXUS_QUOTA_LEDGER_WINDOW_ID,reservationId,workerId,taskId,heartbeatId,expectedLeaseVersion,extensionSeconds},
  {nowEpoch,nonceFactory,githubOidcToken});
 return result.body;
}
/** Reconcile only from authoritative response-header observations linked to the uncertain reservation. */
export async function reconcileUncertainQuotaReservation({env,credentialScope,taskId,githubOidcToken,reservationId,workerId,nowEpoch,nonceFactory}){
 requireText(reservationId,"reservationId");requireText(workerId,"workerId");requireText(taskId,"taskId",128);
 const result=await ledgerCall(env,"reconcileUncertain",{provider:"github",credentialScope:credentialScope??env?.NEXUS_QUOTA_INSTALLATION_SCOPE,
  windowId:env?.NEXUS_QUOTA_LEDGER_WINDOW_ID,reservationId,workerId,taskId},{nowEpoch,nonceFactory,githubOidcToken});
 return result.body;
}
