# TASK-0002: Read-only Antigravity smoke test

Objective: prove that one tiny Antigravity task can read a project file and return a valid completion report promptly.
Scope: use a file-reading tool to read only frontend/package.json and report its name and scripts.build values. No implementation changes are requested.
Inspected baseline: Codex read this file and Git status; the repository has extensive pre-existing tracked and untracked work, including partial TASK-0001 UI changes. Preserve everything.
Constraints: do not edit, create or delete any project files; do not run commands, builds, tests, browser tools, MCP discovery, other agents or bridge commands. Do not implement TASK-0001. Read only the approved task snapshot and frontend/package.json. Do not investigate unrelated files. Finish immediately after this one read.
Acceptance criteria: report the exact package name and build script from frontend/package.json and state that no project files were modified. Return the structured output required by the host: completed=true, report as a Markdown string containing these two values and the no-changes statement, blockers=[]. If the read is blocked, return completed=false and explain the blocker instead of retrying.
Verification: the host's read-only Codex reviewer should compare the reported values to frontend/package.json; no commands or UI tests are necessary. A valid structured completion report is the smoke-test deliverable.
