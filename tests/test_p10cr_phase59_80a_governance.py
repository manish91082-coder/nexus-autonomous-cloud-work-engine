import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]

class Phase5980GovernanceTests(unittest.TestCase):
    def test_p59_003_is_the_only_active_p0(self):
        state = json.loads((ROOT / "control/mission_state.json").read_text())
        queue = json.loads((ROOT / "control/automation_queue.json").read_text())
        self.assertEqual(queue.get("current_task"), "P59-003")
        self.assertEqual(queue.get("queue_policy", {}).get("current_task"), "P59-003")
        tasks = {row["id"]: row for row in queue.get("tasks", [])}
        self.assertEqual(tasks["P59-003"]["status"], "IN_PROGRESS")
        self.assertEqual(tasks["P59-003"]["priority"], "P0")
        self.assertEqual(tasks["P59-001"]["status"], "PAUSED")
        self.assertEqual(tasks["P59-002"]["status"], "BLOCKED")
        active = [row["id"] for row in tasks.values() if row.get("status") in ("IN_PROGRESS", "ACTIVE")]
        self.assertEqual(active, ["P59-003"])
        self.assertEqual(state.get("current_task"), "P59-003")
        self.assertIn("P59-003_ONLY", state.get("execution_mode", ""))

    def test_compute_worker_is_read_only_and_has_no_publisher_credentials(self):
        worker = (ROOT / ".github/workflows/mission-autonomous-worker.yml").read_text()
        self.assertRegex(worker, r"(?m)^permissions:\n  contents: read$")
        self.assertNotRegex(worker, r"(?i)\bgit\s+(push|commit|tag)\b")
        self.assertNotIn("actions/create-github-app-token@", worker)
        self.assertNotRegex(worker, r"\$\{\{\s*secrets\.")
        self.assertIn('NEXUS_P10CR_DISPATCH_ENABLED: "false"', worker)

if __name__ == "__main__":
    unittest.main()
