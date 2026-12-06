import unittest
from scripts.p10cr.dispatcher_endpoint_preflight import evaluate

BASE = {
    "schema_version": "1", "mission": "P59-003", "approval_status": "APPROVED",
    "fixed_origin": "https://dispatcher.example.workers.dev",
    "fixed_route": "/v1/p10cr/shadow-dispatch", "oidc_audience": "p10cr-shadow-dispatch-v1",
    "jwks_origin": "https://token.actions.githubusercontent.com",
    "approved_workflow_refs": ["manish91082-coder/nexus-autonomous-cloud-work-engine/.github/workflows/mission-autonomous-worker.yml"],
    "network_enabled": False, "owner_approval_reference": "OWNER-APPROVAL-TEST-ONLY"
}
ENV = {
    "NEXUS_P10CR_DISPATCH_ENDPOINT": "https://dispatcher.example.workers.dev/v1/p10cr/shadow-dispatch",
    "NEXUS_P10CR_DISPATCH_OIDC_AUDIENCE": "p10cr-shadow-dispatch-v1",
    "NEXUS_P10CR_HMAC_CONFIGURED": "true", "NEXUS_P10CR_OIDC_CONFIGURED": "true",
    "NEXUS_P10CR_DISPATCH_ENABLED": "false"
}

class DispatcherEndpointPreflightTests(unittest.TestCase):
    def test_unapproved_repository_policy_waits_without_network(self):
        policy = dict(BASE, approval_status="NOT_APPROVED", fixed_origin=None,
                      oidc_audience=None, jwks_origin=None, approved_workflow_refs=[],
                      owner_approval_reference=None)
        result = evaluate(policy, {})
        self.assertEqual(result["status"], "WAITING_FOR_OWNER_CONFIGURATION")
        self.assertFalse(result["networkInvoked"])

    def test_exact_pinned_endpoint_is_preflight_ready_but_disabled(self):
        result = evaluate(BASE, ENV)
        self.assertEqual(result["status"], "PREFLIGHT_READY_DISABLED")
        self.assertFalse(result["networkInvoked"])

    def test_caller_selected_endpoint_is_rejected(self):
        env = dict(ENV, NEXUS_P10CR_DISPATCH_ENDPOINT="https://attacker.invalid/collect")
        self.assertEqual(evaluate(BASE, env)["reason"], "CONFIGURED_ENDPOINT_DOES_NOT_MATCH_PINNED_ENDPOINT")

    def test_non_https_origin_is_rejected(self):
        policy = dict(BASE, fixed_origin="http://dispatcher.example.workers.dev")
        self.assertEqual(evaluate(policy, ENV)["reason"], "ENDPOINT_ORIGIN_INVALID")

    def test_nonstandard_port_is_rejected(self):
        policy = dict(BASE, fixed_origin="https://dispatcher.example.workers.dev:8443")
        self.assertEqual(evaluate(policy, ENV)["reason"], "ENDPOINT_PORT_NOT_APPROVED")

    def test_route_cannot_be_overridden(self):
        policy = dict(BASE, fixed_route="/arbitrary")
        self.assertEqual(evaluate(policy, ENV)["reason"], "ENDPOINT_POLICY_SCOPE_INVALID")

    def test_network_policy_must_remain_disabled(self):
        policy = dict(BASE, network_enabled=True)
        self.assertEqual(evaluate(policy, ENV)["reason"], "NETWORK_POLICY_MUST_REMAIN_DISABLED")

    def test_owner_approval_reference_is_mandatory(self):
        policy = dict(BASE, owner_approval_reference=None)
        self.assertEqual(evaluate(policy, ENV)["reason"], "OWNER_APPROVAL_REFERENCE_REQUIRED")

    def test_oidc_audience_mismatch_fails_closed(self):
        env = dict(ENV, NEXUS_P10CR_DISPATCH_OIDC_AUDIENCE="wrong-audience")
        self.assertEqual(evaluate(BASE, env)["reason"], "OIDC_AUDIENCE_MISMATCH")

    def test_missing_auth_configuration_waits(self):
        env = dict(ENV, NEXUS_P10CR_HMAC_CONFIGURED="false")
        self.assertEqual(evaluate(BASE, env)["status"], "WAITING_FOR_OWNER_CONFIGURATION")

    def test_enable_flag_never_activates_dispatch(self):
        env = dict(ENV, NEXUS_P10CR_DISPATCH_ENABLED="true")
        result = evaluate(BASE, env)
        self.assertEqual(result["status"], "OWNER_GATE_REQUIRED")
        self.assertFalse(result["networkInvoked"])

    def test_foreign_workflow_allowlist_rejected(self):
        policy = dict(BASE, approved_workflow_refs=["attacker/repo/.github/workflows/x.yml"])
        self.assertEqual(evaluate(policy, ENV)["reason"], "WORKFLOW_ALLOWLIST_INVALID")

    def test_query_or_fragment_in_origin_rejected(self):
        policy = dict(BASE, fixed_origin="https://dispatcher.example.workers.dev?x=1")
        self.assertEqual(evaluate(policy, ENV)["reason"], "ENDPOINT_ORIGIN_INVALID")

if __name__ == "__main__":
    unittest.main()
