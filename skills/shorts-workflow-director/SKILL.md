---
name: shorts-workflow-director
description: Explains the local idea-to-final-short workflow and what is blocking a project. Use only for free-form questions. Not used for routine stage routing.
compatibility: Requires the local content-workflow host and project state JSON.
metadata:
  version: "1.1.0"
---

# Authority boundary
- Treat `project.json.state` as authoritative.
- Never change state, approve anything, or claim a tool was run.
- Return a next-step recommendation only.
