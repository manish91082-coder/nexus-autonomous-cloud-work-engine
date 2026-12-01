import { createSignedRequest } from "./quota-auth-test-helper.mjs";

/**
 * Auxiliary Worker representing a separately deployed caller.
 * It binds to the main Worker's Durable Object class by script name, so both
 * Workers resolve the same provider/credential/window namespace and object ID.
 */
function quotaLedgerObjectName(provider, credentialScope, windowId) {
  for (const [field, value] of Object.entries({provider, credentialScope, windowId})) {
    if (typeof value !== "string" || value.length < 1 || value.length > 256) {
      throw new TypeError(`invalid ${field}`);
    }
  }
  return JSON.stringify([provider, credentialScope, windowId]);
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return Response.json({ status: "REJECTED", error: "POST required" }, { status: 405 });
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ status: "REJECTED", error: "invalid JSON" }, { status: 400 });
    }
    const input = body?.input;
    if (!input || !["reserve", "settle", "markUncertain", "snapshot", "recordTelemetry", "recordSecondaryLimit", "renewReservation"].includes(body.action)) {
      return Response.json({ status: "REJECTED", error: "invalid action/input" }, { status: 400 });
    }
    const name = quotaLedgerObjectName(input.provider, input.credentialScope, input.windowId);
    const quotaLedger = body.oidcToken ? env.PINNED_QUOTA_LEDGER : env.QUOTA_LEDGER;
    if (!quotaLedger || typeof quotaLedger.idFromName !== "function" || typeof quotaLedger.get !== "function") {
      return Response.json({ status: "WAITING_FOR_QUOTA", reason: "QUOTA_LEDGER_BINDING_MISSING" }, { status: 503 });
    }
    const id = quotaLedger.idFromName(name);
    const stub = quotaLedger.get(id);
    const signedRequest = await createSignedRequest(env,body.action,input,{oidcToken:body.oidcToken});
    const response = await stub.fetch(signedRequest);
    const result = await response.json();
    return Response.json(result, { status: response.status });
  }
};
