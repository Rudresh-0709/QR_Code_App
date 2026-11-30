---
name: bridge-plan
description: Prepare and review a scoped coding task with the user, then submit their explicitly approved plan to the local Antigravity host runner and follow its bounded implementation and Codex review loop.
---

# Approved host handoff

Use the Agent Bridge Host MCP tools. Call health first. Never launch an agent
through the restricted shell or operate an IDE UI. An unavailable host is a
setup blocker, not permission to fall back to another launch path.

1. Inspect the actual source, relevant project instructions and existing Git
   changes using available project tools. If you cannot inspect them, state the
   missing access and stop planning until evidence is available; do not invent
   paths, observations or test outcomes.
2. Use draft_task with the registered project ID. Include objective, in/out of
   scope, files, preservation of existing changes, implementation steps,
   acceptance criteria, verification commands and report requirements.
3. Show the task ID, full meaningful plan, SHA-256, permission mode and total
   implementation-round limit to the user. Two rounds means one initial
   implementation and at most one correction, each followed by a Codex review.
   Stop here until the user explicitly approves that plan, for example saying
   "go forward". Permission to set up or fix this bridge never approves a task.
4. After that approval, call approve_task with the exact project ID, task ID,
   displayed SHA-256, agreed max_rounds and approval=go_forward_after_plan_review.
   Do not ask the user to type a dispatch command. If the plan was changed after
   review, show the new plan/hash and obtain its approval first.
5. Use wait_result (up to 45 seconds per call), status and result to follow the
   job, sharing concise progress. The Windows host automatically invokes agy,
   runs a separate read-only Codex CLI review and sends in-scope corrections
   within the approved limit. It stops on APPROVE, INCONCLUSIVE, errors,
   permission blockers or the limit. Do not launch duplicate jobs or manually
   approve revisions. The host must not silently expand the original task scope.
6. Report final status, changes, actual verification and any remaining blocker.
   CHANGES_REQUESTED at the limit is unfinished work, not completion. A process
   exiting successfully is not evidence all acceptance criteria passed.
7. Failures and cancelled jobs require explicit user instruction before another
   attempt. Cancel only the exact job the user asks to cancel. Never change
   permissions, credentials, round limits, commit, push or deploy on its behalf.

This MCP connection is an authorized interface to a separately started local
runner. It does not grant the shell more permissions or bypass client policy.
It cannot prove that text originated with a human: approval is enforced by
these assistant instructions and the client's configured tool-approval policy.
The review CLI session is separate from this conversation. The host retains
results; automatic notification into an idle chat is not implemented.
