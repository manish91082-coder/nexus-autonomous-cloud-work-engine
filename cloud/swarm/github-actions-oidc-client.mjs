/**
 * GitHub Actions OIDC client helpers.
 * Claim decoding is routing-only; QuotaLedgerDO independently verifies the
 * JWT signature, issuer, audience, time bounds, repository/workflow allowlists,
 * runner environment and run identity before accepting any mutation.
 */
const MAX_TOKEN_LENGTH=16384;
const ISSUER="https://token.actions.githubusercontent.com";
function decodeBase64Url(value){
 if(typeof value!=="string"||!/^[A-Za-z0-9_-]+$/.test(value))throw new TypeError("OIDC_BASE64URL_INVALID");
 const normalized=value.replace(/-/g,"+").replace(/_/g,"/");
 const padded=normalized+"=".repeat((4-normalized.length%4)%4);
 const binary=atob(padded);
 return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
function validRun(value){return typeof value==="string"&&/^\d{1,20}$/.test(value);}
function validSha(value){return typeof value==="string"&&/^[a-f0-9]{40}$/i.test(value);}
export function readUntrustedGitHubActionsClaims(token){
 if(typeof token!=="string"||token.length<128||token.length>MAX_TOKEN_LENGTH)throw new TypeError("OIDC_TOKEN_MISSING_OR_INVALID");
 const parts=token.split(".");
 if(parts.length!==3||parts.some(part=>!part))throw new TypeError("OIDC_JWT_SHAPE_INVALID");
 let claims;
 try{claims=JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));}
 catch{throw new TypeError("OIDC_JWT_PAYLOAD_INVALID");}
 if(!claims||typeof claims!=="object"||Array.isArray(claims))throw new TypeError("OIDC_JWT_CLAIMS_INVALID");
 const audiences=Array.isArray(claims.aud)?claims.aud:[claims.aud];
 if(claims.iss!==ISSUER||!audiences.some(value=>typeof value==="string"))throw new TypeError("OIDC_JWT_CLAIMS_INVALID");
 if(typeof claims.repository!=="string"||typeof claims.repository_id!=="string"
  ||typeof claims.repository_owner!=="string"||typeof claims.repository_owner_id!=="string"
  ||typeof claims.ref!=="string"||claims.ref_type!=="branch"
  ||typeof claims.workflow_ref!=="string"||!validSha(claims.workflow_sha)
  ||typeof claims.event_name!=="string"||typeof claims.sub!=="string"
  ||!validRun(claims.run_id)||!validRun(claims.run_attempt)||!validSha(claims.sha)
  ||typeof claims.runner_environment!=="string"
  ||typeof claims.jti!=="string"||claims.jti.length<8||claims.jti.length>256)
  throw new TypeError("OIDC_JWT_CLAIMS_INVALID");
 return {
  iss:claims.iss,aud:claims.aud,repository:claims.repository,repository_id:claims.repository_id,
  repository_owner:claims.repository_owner,repository_owner_id:claims.repository_owner_id,
  ref:claims.ref,ref_type:claims.ref_type,workflow_ref:claims.workflow_ref,
  workflow_sha:claims.workflow_sha.toLowerCase(),event_name:claims.event_name,sub:claims.sub,
  run_id:claims.run_id,run_attempt:claims.run_attempt,sha:claims.sha.toLowerCase(),
  runner_environment:claims.runner_environment,jti:claims.jti
 };
}
/** Request a short-lived token only from the GitHub Actions token endpoint. Never log or persist it. */
export async function requestGitHubActionsOidcToken({requestUrl,requestToken,audience,fetchImpl=fetch}){
 if(typeof requestUrl!=="string"||requestUrl.length>4096||typeof requestToken!=="string"
  ||requestToken.length<32||requestToken.length>8192||typeof audience!=="string"
  ||audience.length<8||audience.length>256)throw new TypeError("OIDC_REQUEST_CONFIGURATION_INVALID");
 let url;
 try{url=new URL(requestUrl);}catch{throw new TypeError("OIDC_REQUEST_URL_INVALID");}
 if(url.protocol!=="https:"||url.hostname!=="pipelines.actions.githubusercontent.com"
  ||url.port!==""||url.username!==""||url.password!==""||url.hash)
  throw new TypeError("OIDC_REQUEST_HOST_NOT_ALLOWED");
 url.searchParams.set("audience",audience);
 const response=await fetchImpl(url.toString(),{
  method:"GET",headers:{authorization:"Bearer "+requestToken,accept:"application/json"},
  redirect:"manual",cache:"no-store"
 });
 if(!response||response.status!==200)throw new Error("OIDC_TOKEN_REQUEST_FAILED");
 let body;
 try{body=await response.json();}catch{throw new Error("OIDC_TOKEN_RESPONSE_INVALID");}
 if(!body||typeof body.value!=="string"||body.value.length<128||body.value.length>MAX_TOKEN_LENGTH)
  throw new Error("OIDC_TOKEN_RESPONSE_INVALID");
 return body.value;
}
