# JobPilot AI — Claude Code Entry Point

@AGENTS.md

Read `docs/PROJECT_STATUS.md` before relying on historical phase notes.
`AGENTS.md` owns the shared project rules; do not duplicate or override them here.
This repository does not depend on a parent file at a machine-specific path.

## Specialist roles

The canonical role instructions are `docs/agents/backend.md`,
`docs/agents/frontend.md` and `docs/agents/reviewer.md`.
The files in `.claude/agents/` expose these roles as Claude Code subagents.
Use them when requested; otherwise apply the relevant role in the main session.
See `docs/AI_AGENTS.md` for cross-tool usage and handoffs.

These contributor agents are separate from JobPilot's application AI layer.
Their availability does not configure an API provider or enable AI in production.
