#!/usr/bin/env python3
"""No-network, fail-closed preflight for the P59-003 shadow dispatcher."""
from __future__ import annotations
import json
import os
import pathlib
import re
import sys
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[2]
POLICY_PATH = ROOT / "governance/P59-003_DISPATCHER_ENDPOINT_POLICY.json"
EXPECTED_ROUTE = "/v1/p10cr/shadow-dispatch"
SAFE_AUDIENCE = re.compile(r"^[A-Za-z0-9._:/-]{8,256}$")


def _origin(value: str) -> str:
    if not isinstance(value, str) or not value or len(value) > 512:
        raise ValueError("ENDPOINT_ORIGIN_INVALID")
    parsed = urlsplit(value)
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
            or parsed.path not in ("", "/") or parsed.query or parsed.fragment):
        raise ValueError("ENDPOINT_ORIGIN_INVALID")
    if parsed.port not in (None, 443):
        raise ValueError("ENDPOINT_PORT_NOT_APPROVED")
    return f"https://{parsed.hostname.lower()}"


def evaluate(policy: dict, env: dict) -> dict:
    if not isinstance(policy, dict) or policy.get("schema_version") != "1":
        return {"status": "FAIL_CLOSED", "reason": "ENDPOINT_POLICY_INVALID"}
    if policy.get("mission") != "P59-003" or policy.get("fixed_route") != EXPECTED_ROUTE:
        return {"status": "FAIL_CLOSED", "reason": "ENDPOINT_POLICY_SCOPE_INVALID"}
    if policy.get("network_enabled") is not False:
        return {"status": "FAIL_CLOSED", "reason": "NETWORK_POLICY_MUST_REMAIN_DISABLED"}

    configured_endpoint = env.get("NEXUS_P10CR_DISPATCH_ENDPOINT", "")
    configured_audience = env.get("NEXUS_P10CR_DISPATCH_OIDC_AUDIENCE", "")
    hmac_present = env.get("NEXUS_P10CR_HMAC_CONFIGURED") == "true"
    oidc_present = env.get("NEXUS_P10CR_OIDC_CONFIGURED") == "true"
    enabled = env.get("NEXUS_P10CR_DISPATCH_ENABLED") == "true"

    approval = policy.get("approval_status") == "APPROVED"
    fixed_origin = policy.get("fixed_origin")
    audience = policy.get("oidc_audience")
    jwks_origin = policy.get("jwks_origin")
    workflow_refs = policy.get("approved_workflow_refs")
    owner_ref = policy.get("owner_approval_reference")

    if not approval:
        return {"status": "WAITING_FOR_OWNER_CONFIGURATION",
                "reason": "OWNER_APPROVED_ENDPOINT_POLICY_MISSING",
                "endpointConfigured": bool(configured_endpoint),
                "hmacConfigured": hmac_present, "oidcConfigured": oidc_present,
                "dispatchEnabled": enabled, "networkInvoked": False}
    if not isinstance(owner_ref, str) or not owner_ref.strip():
        return {"status": "FAIL_CLOSED", "reason": "OWNER_APPROVAL_REFERENCE_REQUIRED"}
    try:
        normalized_origin = _origin(fixed_origin)
        normalized_jwks = _origin(jwks_origin)
    except ValueError as exc:
        return {"status": "FAIL_CLOSED", "reason": str(exc)}
    if normalized_origin != fixed_origin or normalized_jwks != jwks_origin:
        return {"status": "FAIL_CLOSED", "reason": "POLICY_ORIGIN_NOT_CANONICAL"}
    if not isinstance(audience, str) or not SAFE_AUDIENCE.fullmatch(audience):
        return {"status": "FAIL_CLOSED", "reason": "OIDC_AUDIENCE_POLICY_INVALID"}
    if not isinstance(workflow_refs, list) or not workflow_refs or any(
        not isinstance(x, str) or not x.startswith("manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/")
        for x in workflow_refs
    ):
        return {"status": "FAIL_CLOSED", "reason": "WORKFLOW_ALLOWLIST_INVALID"}

    expected_endpoint = fixed_origin + EXPECTED_ROUTE
    if configured_endpoint != expected_endpoint:
        return {"status": "FAIL_CLOSED", "reason": "CONFIGURED_ENDPOINT_DOES_NOT_MATCH_PINNED_ENDPOINT",
                "networkInvoked": False}
    if configured_audience != audience:
        return {"status": "FAIL_CLOSED", "reason": "OIDC_AUDIENCE_MISMATCH", "networkInvoked": False}
    if not hmac_present or not oidc_present:
        return {"status": "WAITING_FOR_OWNER_CONFIGURATION",
                "reason": "INGRESS_AUTH_CONFIGURATION_INCOMPLETE", "networkInvoked": False}
    if enabled:
        return {"status": "OWNER_GATE_REQUIRED",
                "reason": "PREFLIGHT_NEVER_ENABLES_NETWORK_DISPATCH", "networkInvoked": False}
    return {"status": "PREFLIGHT_READY_DISABLED",
            "reason": "PINNED_CONFIGURATION_PRESENT_BUT_DISPATCH_DISABLED",
            "networkInvoked": False}


def main() -> int:
    policy = json.loads(POLICY_PATH.read_text(encoding="utf-8"))
    result = evaluate(policy, dict(os.environ))
    pathlib.Path("dispatcher_preflight_report.json").write_text(
        json.dumps(result, sort_keys=True, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(result, sort_keys=True))
    return 0 if result["status"] in ("WAITING_FOR_OWNER_CONFIGURATION", "PREFLIGHT_READY_DISABLED") else 1


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(json.dumps({"status": "FAIL_CLOSED", "reason": type(exc).__name__}))
        raise SystemExit(1)
