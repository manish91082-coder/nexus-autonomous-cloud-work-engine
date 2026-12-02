// TEST-ONLY RSA signing fixture. Never use this private test key in any deployment.
const encoder = new TextEncoder();

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");
}

function toBase64(bytes) {
  let binary = "";
  for (const value of new Uint8Array(bytes)) binary += String.fromCharCode(value);
  return btoa(binary);
}

export async function createTestOidcToken(env,overrides={}) {
 const {signingRepository,...claimOverrides}=overrides;
 const repository=claimOverrides.repository||"fixture-a/repo";
 const policyRepository=signingRepository||repository;
 const repos=JSON.parse(env.NEXUS_GITHUB_OIDC_REPOSITORIES_JSON||"{}");
 const policy=repos[policyRepository]; if(!policy)throw new TypeError("test signing repository not registered");
 const ref=claimOverrides.ref||"refs/heads/master";
 const sha=claimOverrides.sha||"a".repeat(40);
 const workflowRef=claimOverrides.workflow_ref||repository+"/.github/workflows/mission-autonomous-worker.yml@"+ref;
 const now=Math.floor(Date.now()/1000);
 const claims={iss:"https://token.actions.githubusercontent.com",aud:env.NEXUS_GITHUB_OIDC_AUDIENCE,
  sub:"repo:"+repository+":ref:"+ref,repository,repository_id:String(policy.repositoryId),
  repository_owner:policy.owner,repository_owner_id:String(policy.ownerId),workflow_ref:workflowRef,job_workflow_ref:workflowRef,
  ref,ref_type:"branch",event_name:"schedule",run_id:claimOverrides.run_id||"9001",run_attempt:claimOverrides.run_attempt||"1",
  sha,workflow_sha:claimOverrides.workflow_sha||sha,runner_environment:"github-hosted",
  iat:now-2,nbf:now-2,exp:now+300,jti:"test-jti-"+crypto.randomUUID()};
 Object.assign(claims,claimOverrides);
 const encode=value=>{const bytes=new TextEncoder().encode(JSON.stringify(value));let binary="";
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary).replace(/=/g,"").replaceAll("+","-").replaceAll("/","_");};
 const unsigned=encode({alg:"RS256",typ:"JWT",kid:"p59-78-test-key-1"})+"."+encode(claims);
 const key=await crypto.subtle.importKey("jwk",{"kty":"RSA","use":"sig","alg":"RS256","kid":"p59-78-test-key-1","n":"yLo9Ddk32UHtZIyo25qWR2jzwO76LZtKAvtH-Q1d-OKci0BuIPSGcftAQR8fWolMyhZ38_0RhayXVjiokUAy96MeiEmc9muYrb_2jhv-DHnKekexnpCvHbm1nm05hT_nKSGYEjzh2dJajW2t4fvrc5Fz55dS1oA5dZ7ZCwYMEDgStm2ggJyswYSL6HOH8pi2OSD3xSuebiHOGSGf5uIuz7IzINxIq93DVYIsh8jXmiYbfUI2O_Iy9g7Ex4TBeicA-d7MyDPf9scvZ_Fgy8HGlpS7YYC-dGpGiqwqHqfC4mnLB73jIiWdZpaKQcUK8N8XT-P7y3cE7-o2be3gVhSP5w","e":"AQAB","d":"GKvDS0tycNKIkf4z1uH2LIq6wvDccPSQMTOfUf4RmcCIixj9MDG9wI6oBBkGKoOLm58NWUC2gZ6H70IBffDNEuDKpOefUi5BUsGwVSEdpXzmpQbgzuNrkpS7vOAh3L3Q9J47aapv--y90nozj_39n3O2MjXIKbMS3OEMPi2dF_UEg44KCcmkXdGdyI-Cs73NOiPtJRlp0wb5OZbWwH0aqaSLDYiMdhmkI10Bct5JVLo69BV22QZJxIT8FK-Z0cpYCdkVqt3EzihWhd8u_kzKIMn-4Z4FEaFZeB6fcFgE6lIndgw8ubgPmw44tvGguiaGyI33MHKWzdRB9rWknrRpGQ","p":"8yAvlGCSwIk8CcKEMZ6Nti5Cd5it9chh10v3FiDuX7wzP0UIZ6mk82tONFsycanvqzAcZUvXRi03SrtJV7ezUTzYDfAPi8E9FPsUFXq0vK0bcC6AA_r5Hl_4YAOZrE3JD-rIkB28AiordGzZ3vsEWdOOZr1jj6RVLL8bnkdSqxs","q":"01tNSJxgzvdaqxO_HcfvIPhNylnbaqjWzpR3R5gAOwvENtHkiFl1ebko2hTCgSy08G80R2dgeC8vnpti1oDhp-n-RnUg8FJ85Gv7307FAhtuLkIykmCTWcNISWRD2rGD2TQrGxVLmCZFp2rieVr5okc0H90LUGpYPxOtMLnFzyU","dp":"i0Zp2z8DcoZrPVAP-HjSx4VykB6HsR_sZLBgyG1vAKrIVLtQGEpHcyaKc1W27QQjhtaVvbWXid0HKqllV3mloKkRP9LApRe6zRUUKUXU2az05evNa_pO0Ya6uw30747T2mluIZjXBgpwQE7G9ISptmeJ0PM3YKcMIAkOYjqLcfc","dq":"Byp7TlDu_1Vnn5FF046pzuZcTNYLGGytC8gA206OA3J8rpcjNnRCBWR_vBUkGxkW8Wfzz8_zd1-yL6B5E2i_PeAzHNRvz3YcgeofWgzjpRSlAbCA4nGfzVVPqB1cJ5gJLl4UcBCixX_WsLxw_UhWWmgrnkDyV0GjyE-0eYhy6nk","qi":"T7xDkc4BlB0FTvOlnqNCwQaucwjtBG8rVejnmV3SopEa1Tfo_z96ZJU5CEI5zEL8n7tlUxpFMK0bVSUU3jb7w7dp2pvWbZlXJa_Q3Kt2TBKvWJkj5rfe2-kjtFA1fgQFnX-bx9POynFZyl4duQcyvyI3fDUVpsnG0CAXzNRJiXQ"},{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned));
 let binary="";for(const byte of new Uint8Array(sig))binary+=String.fromCharCode(byte);
 return unsigned+"."+btoa(binary).replace(/=/g,"").replaceAll("+","-").replaceAll("/","_");
}

export async function createSignedRequest(env, action, input, options = {}) {
  const callerId = options.callerId ?? env.NEXUS_QUOTA_CALLER_ID;
  const secret = options.secret ?? env.NEXUS_QUOTA_CALLER_SECRET;
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000);
  const nonce = options.nonce ?? crypto.randomUUID();
  if (typeof callerId !== "string" || !callerId) throw new TypeError("callerId required");
  if (typeof secret !== "string" || secret.length < 32) throw new TypeError("test signing key too short");
  const body = JSON.stringify({ action, input });
  const bodyBytes = encoder.encode(body);
  const digest = await crypto.subtle.digest("SHA-256", bodyBytes);
  const bodyHash = toHex(digest);
  const method = "POST";
  const path = "/rpc";
  const canonicalParts=[callerId,timestamp,nonce,method,path,bodyHash];
  if(options.oidcToken){const tokenDigest=await crypto.subtle.digest("SHA-256",encoder.encode(options.oidcToken));canonicalParts.push(toHex(tokenDigest));}
  const canonical=canonicalParts.join("\n");
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(canonical));
  return new Request("https://quota-ledger.internal/rpc", {
    method,
    headers: {
      "content-type": "application/json",
      "x-nexus-caller-id": callerId,
      "x-nexus-timestamp": String(timestamp),
      "x-nexus-nonce": nonce,
      "x-nexus-signature": toBase64(signature),
      ...(options.oidcToken?{"x-nexus-github-oidc-token":options.oidcToken}:{})
    },
    body
  });
}

export async function signedCall(stub, env, action, input, options = {}) {
  const request = await createSignedRequest(env, action, input, options);
  const response = await stub.fetch(request);
  return { httpStatus: response.status, body: await response.json() };
}
