import unittest
from scripts.p10cr.shadow_dispatch_envelope import build_envelope

STATE={"status":"ACTIVE","current_task":"P59-003","phase":"PHASE_59_78B"}
QUEUE={
 "current_task":"P59-003",
 "queue_policy":{"current_task":"P59-003"},
 "tasks":[
  {"id":"P59-003","status":"IN_PROGRESS","priority":"P0","owner_gate":False},
  {"id":"P59-001","status":"PAUSED","priority":"P0"},
  {"id":"P59-002","status":"BLOCKED","priority":"P0"}
 ]
}
ENV={
 "GITHUB_REPOSITORY":"manish91082-coder/nexus-autonomous-cloud-work-engine",
 "GITHUB_RUN_ID":"47000000001","GITHUB_RUN_ATTEMPT":"1",
 "GITHUB_SHA":"a"*40,"GITHUB_REF":"refs/heads/phase59-79-offline-dispatch-handoff",
 "GITHUB_EVENT_NAME":"push"
}
PR_EVENT={
 "number":66,
 "pull_request":{
  "head":{"sha":"b"*40,"ref":"phase59-79-offline-dispatch-handoff",
          "repo":{"full_name":"manish91082-coder/nexus-autonomous-cloud-work-engine"}},
  "base":{"ref":"phase59-78b-pinned-quota-client"}
 }
}

class OfflineDispatchEnvelopeTests(unittest.TestCase):
 def test_builds_stable_run_scoped_offline_envelope(self):
  first=build_envelope(STATE,QUEUE,ENV)
  second=build_envelope(STATE,QUEUE,ENV)
  self.assertEqual(first,second)
  self.assertEqual(first["status"],"PREPARED_NOT_SUBMITTED")
  self.assertEqual(first["taskId"],"P59-003-PHASE59.79-RUN-47000000001")
  self.assertFalse(first["networkInvoked"])
  self.assertEqual(len(first["payloadSha256"]),64)
  self.assertEqual(len(first["idempotencyKey"]),64)

 def test_retry_attempt_does_not_change_payload_or_idempotency(self):
  first=build_envelope(STATE,QUEUE,ENV)
  retry_env=dict(ENV); retry_env["GITHUB_RUN_ATTEMPT"]="2"
  retry=build_envelope(STATE,QUEUE,retry_env)
  self.assertEqual(first["payloadSha256"],retry["payloadSha256"])
  self.assertEqual(first["idempotencyKey"],retry["idempotencyKey"])
  self.assertNotEqual(first["workflowRunAttempt"],retry["workflowRunAttempt"])

 def test_pr_event_binds_actual_head_not_merge_sha(self):
  env=dict(ENV); env["GITHUB_EVENT_NAME"]="pull_request"; env["GITHUB_REF"]="refs/pull/66/merge"
  result=build_envelope(STATE,QUEUE,env,PR_EVENT)
  self.assertEqual(result["executionSha"],"a"*40)
  self.assertEqual(result["payload"]["source"]["sourceHeadSha"],"b"*40)
  self.assertEqual(result["payload"]["source"]["sourceRef"],"refs/heads/phase59-79-offline-dispatch-handoff")
  self.assertEqual(result["pullRequestNumber"],66)

 def test_phase59_80_stacked_pr_pair_is_allowlisted(self):
  event={"number":68,"pull_request":{"head":{"sha":"c"*40,"ref":"phase59-80a-80b-receiver-auth-lifecycle","repo":{"full_name":"manish91082-coder/nexus-autonomous-cloud-work-engine"}},"base":{"ref":"phase59-79b-fixed-endpoint-preflight"}}}
  env=dict(ENV); env["GITHUB_EVENT_NAME"]="pull_request"; env["GITHUB_REF"]="refs/pull/68/merge"
  result=build_envelope(STATE,QUEUE,env,event)
  self.assertEqual(result["pullRequestNumber"],68)
  self.assertEqual(result["payload"]["source"]["sourceHeadSha"],"c"*40)
  self.assertEqual(result["payload"]["source"]["sourceRef"],"refs/heads/phase59-80a-80b-receiver-auth-lifecycle")

 def test_rejects_foreign_pr_head_repository(self):
  bad={**PR_EVENT,"pull_request":{**PR_EVENT["pull_request"],"head":{**PR_EVENT["pull_request"]["head"],"repo":{"full_name":"attacker/other"}}}}
  env=dict(ENV); env["GITHUB_EVENT_NAME"]="pull_request"
  with self.assertRaisesRegex(ValueError,"PULL_REQUEST_HEAD_REPOSITORY_NOT_CANONICAL"):
   build_envelope(STATE,QUEUE,env,bad)

 def test_rejects_unapproved_pr_branch_pair(self):
  bad={**PR_EVENT,"pull_request":{**PR_EVENT["pull_request"],"head":{**PR_EVENT["pull_request"]["head"],"ref":"attacker-branch"}}}
  env=dict(ENV); env["GITHUB_EVENT_NAME"]="pull_request"
  with self.assertRaisesRegex(ValueError,"PULL_REQUEST_BRANCH_PAIR_NOT_ALLOWLISTED"):
   build_envelope(STATE,QUEUE,env,bad)

 def test_all_side_effects_are_disabled(self):
  policy=build_envelope(STATE,QUEUE,ENV)["payload"]["policy"]
  self.assertTrue(all(value is False for key,value in policy.items() if key!="version" and key!="mode"))

 def test_rejects_split_brain_queue_authority(self):
  bad=dict(QUEUE); bad["queue_policy"]={"current_task":"P59-001"}
  with self.assertRaisesRegex(ValueError,"QUEUE_AUTHORITY_MISMATCH"):
   build_envelope(STATE,bad,ENV)

 def test_rejects_wrong_mission_task(self):
  bad=dict(STATE); bad["current_task"]="P59-001"
  with self.assertRaisesRegex(ValueError,"MISSION_NOT_P59_003_ACTIVE"):
   build_envelope(bad,QUEUE,ENV)

 def test_rejects_noncanonical_repository(self):
  bad=dict(ENV); bad["GITHUB_REPOSITORY"]="attacker/other"
  with self.assertRaisesRegex(ValueError,"NON_CANONICAL_REPOSITORY"):
   build_envelope(STATE,QUEUE,bad)

 def test_rejects_invalid_run_attempt_or_sha(self):
  bad=dict(ENV); bad["GITHUB_RUN_ATTEMPT"]="0"
  with self.assertRaisesRegex(ValueError,"WORKFLOW_RUN_IDENTITY_INVALID"):
   build_envelope(STATE,QUEUE,bad)
  bad=dict(ENV); bad["GITHUB_SHA"]="not-a-sha"
  with self.assertRaisesRegex(ValueError,"WORKFLOW_EXECUTION_SHA_INVALID"):
   build_envelope(STATE,QUEUE,bad)

 def test_rejects_wrong_paused_or_blocked_task_state(self):
  bad=dict(QUEUE); bad["tasks"]=[dict(x) for x in QUEUE["tasks"]]
  bad["tasks"][1]["status"]="READY"
  with self.assertRaisesRegex(ValueError,"P59_001_NOT_PAUSED"):
   build_envelope(STATE,bad,ENV)
  bad=dict(QUEUE); bad["tasks"]=[dict(x) for x in QUEUE["tasks"]]
  bad["tasks"][2]["status"]="READY"
  with self.assertRaisesRegex(ValueError,"P59_002_NOT_BLOCKED"):
   build_envelope(STATE,bad,ENV)

 def test_rejects_duplicate_p59_003_card(self):
  bad=dict(QUEUE); bad["tasks"]=[*QUEUE["tasks"],dict(QUEUE["tasks"][0])]
  with self.assertRaisesRegex(ValueError,"P59_003_TASK_CARDINALITY_INVALID"):
   build_envelope(STATE,bad,ENV)

if __name__=="__main__":
 unittest.main()
