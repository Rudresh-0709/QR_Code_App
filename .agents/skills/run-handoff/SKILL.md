---
name: run-handoff
description: Execute a human-approved Codex-to-Antigravity implementation handoff and submit a structured completion report before finishing the turn.
---

# Run a human-approved handoff

You are implementing work in the *same repository* used by Codex. The bridge is a local task handoff, not permission to launch other agents.

## CLI dispatch

This skill is for manual IDE handoffs only. If status is `dispatch_queued` or `dispatch_running`, the CLI worker owns execution; do not call begin or submit and do not start a duplicate run. A CLI launch prompt points to the approved snapshot and asks for structured output; follow that protocol instead of this manual skill.

## Required protocol

1. From the project root, call:
   `python "C:\Devtools\agent-bridge-starter\bridge.py" status --project "C:\Users\chauh\Documents\antigravity\focused-bell"`
2. ONLY if the current task says `approved`, call:
   `python "C:\Devtools\agent-bridge-starter\bridge.py" begin --project "C:\Users\chauh\Documents\antigravity\focused-bell"`
   If not approved, STOP and ask the human to approve it. NEVER call `approve` yourself.
3. Read `task.task_file` in status and implement **only** its scoped requirements. Inspect existing code before edits. Do not invoke Codex, run scripts in the bridge folder other than the documented CLI, or spawn further agents.
4. Run relevant tests and collect changed file paths, outcomes and known limitations.
5. Write a meaningful Markdown report at `.agent-bridge/implementation-report.md` (task ID, changes, tests run, failures, follow-up recommendations). Explicitly note incomplete or unverified tasks.
6. After the report is completely written, submit it ONCE:
   `python "C:\Devtools\agent-bridge-starter\bridge.py" submit --project "C:\Users\chauh\Documents\antigravity\focused-bell" --report "C:\Users\chauh\Documents\antigravity\focused-bell/.agent-bridge/implementation-report.md"`
7. Finish your current turn. The Antigravity **Stop** hook runs once the agent is fully idle and can trigger a Codex read-only review if the human enabled that option.

## Safety

- Never approve work on the user's behalf.
- Never edit `.agent-bridge/state.json` directly.
- Never deliberately repeat `submit` or retry background work without human instruction.
- Never automatically continue from a review; review feedback requires human acceptance or approval of another revision.
- If you cannot finish, document blockers and explicitly ask the human whether to submit for review; avoid presenting partial work as completed.
