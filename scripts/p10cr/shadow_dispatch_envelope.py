#!/usr/bin/env python3
"""Build a deterministic, offline P59-003 handoff envelope. Never submits it."""
from __future__ import annotations
import hashlib
import json
import os
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CANONICAL_REPOSITORY = "manish91082-coder/nexus-autonomous-cloud-work-engine"
BASE_BRANCH = "phase59-78b-pinned-quota-client"
HEAD_BRANCH = "phase59-79-offline-dispatch-handoff"
ALLOWED_PR_BRANCH_PAIRS = frozenset({
    (HEAD_BRANCH, BASE_BRANCH),
    ("phase59-80a-80b-receiver-auth-lifecycle", "phase59-79b-fixed-endpoint-preflight"),
})
POLICY_VERSION = "P59.79-OFFLINE-HANDOFF-1"
SAFE_SHA = re.compile(r"^[a-f0-9]{40}$", re.I)
SAFE_RUN = re.compile(r"^[0-9]{1,20}$")

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)

def digest(value):
    return hashlib.sha256(canonical(value).encode("utf-8")).hexdigest()

def build_envelope(state, queue, env, event_payload=None):
    if state.get("status") != "ACTIVE" or state.get("current_task") != "P59-003":
        raise ValueError("MISSION_NOT_P59_003_ACTIVE")
    if queue.get("current_task") != "P59-003" or queue.get("queue_policy", {}).get("current_task") != "P59-003":
        raise ValueError("QUEUE_AUTHORITY_MISMATCH")
    tasks = queue.get("tasks")
    if not isinstance(tasks, list):
        raise ValueError("QUEUE_TASKS_INVALID")
    selected = [t for t in tasks if isinstance(t, dict) and t.get("id") == "P59-003"]
    if len(selected) != 1:
        raise ValueError("P59_003_TASK_CARDINALITY_INVALID")
    task = selected[0]
    if task.get("status") != "IN_PROGRESS" or task.get("priority") != "P0" or task.get("owner_gate") is True:
        raise ValueError("P59_003_TASK_NOT_DISPATCHABLE")
    if any(isinstance(t, dict) and t.get("id") == "P59-001" and t.get("status") != "PAUSED" for t in tasks):
        raise ValueError("P59_001_NOT_PAUSED")
    if any(isinstance(t, dict) and t.get("id") == "P59-002" and t.get("status") != "BLOCKED" for t in tasks):
        raise ValueError("P59_002_NOT_BLOCKED")

    repository = env.get("GITHUB_REPOSITORY", "")
    run_id = env.get("GITHUB_RUN_ID", "")
    attempt = env.get("GITHUB_RUN_ATTEMPT", "")
    execution_sha = env.get("GITHUB_SHA", "").lower()
    event = env.get("GITHUB_EVENT_NAME", "")
    if repository != CANONICAL_REPOSITORY:
        raise ValueError("NON_CANONICAL_REPOSITORY")
    if not SAFE_RUN.fullmatch(run_id) or not SAFE_RUN.fullmatch(attempt) or int(run_id) < 1 or int(attempt) < 1:
        raise ValueError("WORKFLOW_RUN_IDENTITY_INVALID")
    if not SAFE_SHA.fullmatch(execution_sha):
        raise ValueError("WORKFLOW_EXECUTION_SHA_INVALID")
    if not event or len(event) > 64:
        raise ValueError("WORKFLOW_EVENT_INVALID")

    pull_request_number = None
    if event == "pull_request":
        pr = event_payload.get("pull_request") if isinstance(event_payload, dict) else None
        head = pr.get("head") if isinstance(pr, dict) else None
        base = pr.get("base") if isinstance(pr, dict) else None
        head_repo = head.get("repo") if isinstance(head, dict) else None
        source_head_sha = str(head.get("sha", "")).lower() if isinstance(head, dict) else ""
        head_ref = head.get("ref", "") if isinstance(head, dict) else ""
        base_ref = base.get("ref", "") if isinstance(base, dict) else ""
        if not isinstance(head_repo, dict) or head_repo.get("full_name") != CANONICAL_REPOSITORY:
            raise ValueError("PULL_REQUEST_HEAD_REPOSITORY_NOT_CANONICAL")
        if (head_ref, base_ref) not in ALLOWED_PR_BRANCH_PAIRS:
            raise ValueError("PULL_REQUEST_BRANCH_PAIR_NOT_ALLOWLISTED")
        if not SAFE_SHA.fullmatch(source_head_sha):
            raise ValueError("PULL_REQUEST_HEAD_SHA_INVALID")
        pull_request_number = event_payload.get("number")
        if not isinstance(pull_request_number, int) or pull_request_number < 1:
            raise ValueError("PULL_REQUEST_NUMBER_INVALID")
        source_ref = "refs/heads/" + head_ref
    else:
        source_head_sha = execution_sha
        source_ref = env.get("GITHUB_REF", "")
        if not source_ref.startswith("refs/") or len(source_ref) > 512:
            raise ValueError("WORKFLOW_SOURCE_REF_INVALID")
        base_ref = None

    policy = {
        "version": POLICY_VERSION,
        "mode": "SHADOW_ONLY",
        "modelInference": False,
        "externalNetwork": False,
        "codeExecution": False,
        "repositoryWrite": False,
        "publication": False,
        "accountActions": False,
        "payments": False,
        "ownerApproval": False
    }
    payload = {
        "schemaVersion": "P59.79.DISPATCH_ENVELOPE_V1",
        "projectId": "P10CR",
        "missionTaskId": "P59-003",
        "phase": "PHASE_59_79_OFFLINE_DISPATCH_HANDOFF",
        "source": {
            "repository": repository,
            "sourceHeadSha": source_head_sha,
            "sourceRef": source_ref,
            "event": event,
            "baseRef": base_ref
        },
        "controlHashes": {
            "missionStateSha256": digest(state),
            "automationQueueSha256": digest(queue)
        },
        "policy": policy
    }
    payload_hash = digest(payload)
    task_id = "P59-003-PHASE59.79-RUN-" + run_id
    return {
        "schemaVersion": "P59.79.DISPATCH_REQUEST_V1",
        "status": "PREPARED_NOT_SUBMITTED",
        "projectId": "P10CR",
        "taskType": "P59_003_SHADOW_DISPATCH",
        "taskId": task_id,
        "workflowRunId": run_id,
        "workflowRunAttempt": attempt,
        "executionSha": execution_sha,
        "pullRequestNumber": pull_request_number,
        "payload": payload,
        "payloadSha256": payload_hash,
        "idempotencyKey": digest({"taskId": task_id, "payloadSha256": payload_hash, "policyVersion": POLICY_VERSION}),
        "networkInvoked": False,
        "ownerEndpointConfigured": False,
        "limitations": [
            "This artifact is an offline handoff only; it does not call the Cloudflare dispatcher or SwarmRunDO.",
            "No HMAC secret, OIDC token, provider credential or other secret is read.",
            "Run attempts share a stable task/payload identity; the attempt is separately recorded for downstream attestation.",
            "The receiving dispatcher must independently verify OIDC signature, ingress authorization, lease, fencing, idempotency and durable readback."
        ]
    }

def main():
    state = json.loads((ROOT / "control/mission_state.json").read_text(encoding="utf-8"))
    queue = json.loads((ROOT / "control/automation_queue.json").read_text(encoding="utf-8"))
    event_payload = None
    if os.environ.get("GITHUB_EVENT_NAME") == "pull_request":
        event_path = os.environ.get("GITHUB_EVENT_PATH", "")
        if not event_path:
            raise ValueError("GITHUB_EVENT_PATH_REQUIRED")
        event_payload = json.loads(pathlib.Path(event_path).read_text(encoding="utf-8"))
    envelope = build_envelope(state, queue, os.environ, event_payload)
    pathlib.Path("shadow_dispatch_envelope.json").write_text(
        json.dumps(envelope, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps({
        "status": envelope["status"], "taskId": envelope["taskId"],
        "payloadSha256": envelope["payloadSha256"],
        "idempotencyKey": envelope["idempotencyKey"],
        "sourceHeadSha": envelope["payload"]["source"]["sourceHeadSha"],
        "workflowRunAttempt": envelope["workflowRunAttempt"],
        "networkInvoked": False
    }, indent=2))

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(json.dumps({"status": "FAIL_CLOSED", "reason": str(exc)}))
        sys.exit(1)
