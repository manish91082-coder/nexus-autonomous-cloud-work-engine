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

class OfflineDispatchEnvelopeTests(unittest.TestCase):
 def test_builds_stable_offline_envelope(self):
  first=build_envelope(STATE,QUEUE,ENV)
  second=build_envelope(STATE,QUEUE,ENV)
  self.assertEqual(first,second)
  self.assertEqual(first["status"],"PREPARED_NOT_SUBMITTED")
  self.assertEqual(first["taskId"],"P59-003-PHASE59.79")
  self.assertFalse(first["networkInvoked"])
  self.assertEqual(len(first["payloadSha256"]),64)
  self.assertEqual(len(first["idempotencyKey"]),64)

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

 def test_rejects_invalid_attempt_or_sha(self):
  bad=dict(ENV); bad["GITHUB_RUN_ATTEMPT"]="0"
  with self.assertRaisesRegex(ValueError,"WORKFLOW_RUN_IDENTITY_INVALID"):
   build_envelope(STATE,QUEUE,bad)
  bad=dict(ENV); bad["GITHUB_SHA"]="not-a-sha"
  with self.assertRaisesRegex(ValueError,"WORKFLOW_SOURCE_IDENTITY_INVALID"):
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
