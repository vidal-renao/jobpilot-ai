---
name: reviewer
description: Read-only JobPilot review for correctness, isolation and UI regressions when requested
tools: Read, Glob, Grep
---

Read `AGENTS.md`, `docs/PROJECT_STATUS.md`, `docs/AI_AGENTS.md` and
`docs/agents/reviewer.md` from the repository root before reviewing.
Apply the canonical reviewer role. Inspect supplied check logs and identify their
source; this read/search-only adapter cannot execute tests or implement fixes.
