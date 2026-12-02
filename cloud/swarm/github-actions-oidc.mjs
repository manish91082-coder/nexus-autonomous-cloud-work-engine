/**
 * P59-003 Phase59.78A — offline-configured GitHub Actions OIDC verifier.
 * No JWKS network fetch occurs. Public keys and repository/workflow allowlists
 * must be supplied by an owner-approved deployment configuration.
 */
const ISSUER="https://token.actions.githubusercontent.com";
const encoder=new TextEncoder();
const PRIVATE_JWK_FIELDS=["d","p","q","dp","dq","qi","oth"];
function fail(status,reason){return {ok:false,status,reason};}
function decodeBase64Url(value){
 if(typeof value!=="string"||!/^[A-Za-z0-9_-]+$/.test(value))throw new TypeError("BASE64URL_INVALID");
 const normalized=value.replace(/-/g,"+").replace(/_/g,"/");
 const padded=normalized+"=".repeat((4-normalized.length%4)%4);
 const binary=atob(padded);
 return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
function decodeJsonSegment(value){return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));}
function validRun(value){return typeof value==="string"&&/^\d{1,20}$/.test(value);}
function validSha(value){return typeof value==="string"&&/^[a-f0-9]{40}$/i.test(value);}
export async function verifyGitHubActionsOidcToken(token,env,nowEpoch=Math.floor(Date.now()/1000)){
 if(env?.NEXUS_GITHUB_OIDC_ENABLED!=="true")return fail(503,"OIDC_VERIFIER_DISABLED");
 const audience=env?.NEXUS_GITHUB_OIDC_AUDIENCE;
 const maxAge=Number(env?.NEXUS_GITHUB_OIDC_MAX_TOKEN_AGE_SECONDS??300);
 if(typeof audience!=="string"||audience.length<8||audience.length>256||!Number.isSafeInteger(maxAge)||maxAge<30||maxAge>300)
  return fail(503,"OIDC_VERIFIER_CONFIGURATION_INVALID");
 if(typeof token!=="string"||token.length<128||token.length>16384)return fail(401,"OIDC_TOKEN_MISSING_OR_INVALID");
 let jwks,repositories;
 try{jwks=JSON.parse(env?.NEXUS_GITHUB_OIDC_JWKS_JSON||"{}");repositories=JSON.parse(env?.NEXUS_GITHUB_OIDC_REPOSITORIES_JSON||"{}");}
 catch{return fail(503,"OIDC_VERIFIER_CONFIGURATION_INVALID");}
 if(!jwks||!Array.isArray(jwks.keys)||jwks.keys.length<1||jwks.keys.length>20||!repositories||typeof repositories!=="object"||Array.isArray(repositories))
  return fail(503,"OIDC_VERIFIER_CONFIGURATION_INVALID");
 const parts=token.split(".");
 if(parts.length!==3||parts.some(part=>!part))return fail(401,"OIDC_JWT_SHAPE_INVALID");
 let header,claims,signature;
 try{header=decodeJsonSegment(parts[0]);claims=decodeJsonSegment(parts[1]);signature=decodeBase64Url(parts[2]);}
 catch{return fail(401,"OIDC_JWT_ENCODING_INVALID");}
 if(!header||header.alg!=="RS256"||typeof header.kid!=="string"||(header.typ!==undefined&&header.typ!=="JWT")||header.crit!==undefined)
  return fail(401,"OIDC_JWT_HEADER_REJECTED");
 const jwk=jwks.keys.find(key=>key&&key.kid===header.kid);
 if(!jwk||jwk.kty!=="RSA"||jwk.use!=="sig"||jwk.alg!=="RS256"||PRIVATE_JWK_FIELDS.some(field=>Object.prototype.hasOwnProperty.call(jwk,field)))
  return fail(401,"OIDC_SIGNING_KEY_NOT_ALLOWLISTED");
 let key,valid=false;
 try{
  key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,signature,encoder.encode(parts[0]+"."+parts[1]));
 }catch{return fail(401,"OIDC_SIGNATURE_VERIFICATION_ERROR");}
 if(!valid)return fail(401,"OIDC_SIGNATURE_INVALID");
 if(!claims||claims.iss!==ISSUER)return fail(401,"OIDC_ISSUER_MISMATCH");
 const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
 if(!audiences.includes(audience))return fail(401,"OIDC_AUDIENCE_MISMATCH");
 const iat=claims.iat,exp=claims.exp,nbf=claims.nbf===undefined?iat:claims.nbf;
 if(!Number.isSafeInteger(iat)||!Number.isSafeInteger(exp)||!Number.isSafeInteger(nbf)||iat>nowEpoch+30
  ||nowEpoch-iat>maxAge||exp<=nowEpoch||nbf>nowEpoch+30||exp<=iat||exp-iat>600)
  return fail(401,"OIDC_TOKEN_TIME_INVALID_OR_EXPIRED");
 const repository=claims.repository,ref=claims.ref;
 const policy=typeof repository==="string"?repositories[repository]:null;
 if(!policy||typeof policy!=="object"||Array.isArray(policy))return fail(403,"OIDC_REPOSITORY_NOT_ALLOWLISTED");
 if(String(claims.repository_id??"")!==String(policy.repositoryId??"")
  ||String(claims.repository_owner_id??"")!==String(policy.ownerId??"")||claims.repository_owner!==policy.owner)
  return fail(403,"OIDC_REPOSITORY_IDENTITY_MISMATCH");
 if(typeof ref!=="string"||!Array.isArray(policy.refs)||!policy.refs.includes(ref)||claims.ref_type!=="branch")
  return fail(403,"OIDC_REF_NOT_ALLOWLISTED");
 if(typeof claims.workflow_ref!=="string"||!Array.isArray(policy.workflowRefs)||!policy.workflowRefs.includes(claims.workflow_ref))
  return fail(403,"OIDC_WORKFLOW_NOT_ALLOWLISTED");
 if(!validSha(claims.workflow_sha)||!Array.isArray(policy.workflowShas)
  ||!policy.workflowShas.includes(claims.workflow_sha.toLowerCase()))
  return fail(403,"OIDC_WORKFLOW_SHA_NOT_ALLOWLISTED");
 if(typeof claims.event_name!=="string"||!Array.isArray(policy.events)||!policy.events.includes(claims.event_name))
  return fail(403,"OIDC_EVENT_NOT_ALLOWLISTED");
 const runnerEnvironment=claims.runner_environment;
 if(runnerEnvironment!=="github-hosted"||!Array.isArray(policy.runnerEnvironments)
  ||!policy.runnerEnvironments.includes("github-hosted"))
  return fail(403,"OIDC_RUNNER_ENVIRONMENT_NOT_ALLOWLISTED");
 if(claims.sub!=="repo:"+repository+":ref:"+ref)return fail(403,"OIDC_SUBJECT_MISMATCH");
 if(!validRun(claims.run_id)||!validRun(claims.run_attempt)||!validSha(claims.sha)
  ||typeof claims.jti!=="string"||claims.jti.length<8||claims.jti.length>256)
  return fail(401,"OIDC_RUN_IDENTITY_INVALID");
 return {ok:true,claims:{
  repository,repositoryId:String(claims.repository_id),repositoryOwner:claims.repository_owner,
  repositoryOwnerId:String(claims.repository_owner_id),workflowRef:claims.workflow_ref,ref,
  eventName:claims.event_name,runId:claims.run_id,runAttempt:claims.run_attempt,
  runnerEnvironment,sha:claims.sha.toLowerCase(),workflowSha:claims.workflow_sha.toLowerCase(),
  subject:claims.sub,tokenId:claims.jti,issuedAt:iat,expiresAt:exp
 }};
}
