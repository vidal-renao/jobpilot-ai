# Shared Contributor Agents

These are engineering roles for working on JobPilot AI, not AI agents running
inside the deployed product. The role content is model- and provider-independent.

## Single source of instructions

```text
AGENTS.md                         shared project rules
docs/PROJECT_STATUS.md            current implementation and evidence limits
docs/agents/backend.md            canonical backend role
docs/agents/frontend.md           canonical frontend role
docs/agents/reviewer.md           canonical review role
.opencode/agents/*.md             OpenCode adapters (no pinned models)
.claude/agents/*.md               Claude Code adapters (no pinned models)
CLAUDE.md / GEMINI.md             shared-rule entry points
.github/copilot-instructions.md   Copilot entry point
```

Edit shared behavior in `AGENTS.md` or `docs/agents/`, not separate copies in
each adapter. Paths in these instructions are relative to the repository root.
Adapters tell the assistant to read the role; a Markdown link alone is not a
universal include mechanism. Host/system rules and actual runtime permissions
always apply. Read-only intent in a prompt is not a sandbox.

## Usage by environment

| Environment | How to use |
|---|---|
| OpenCode | Start in this repository. `backend`, `frontend` and `reviewer` use `mode: all`, so they can be selected as primary agents or invoked with `@backend`, `@frontend`, `@reviewer`. Model is inherited from the current selection; use `/models` to change it. Restart OpenCode after changing agent files. |
| Codex | The root `AGENTS.md` is the entry point. Ask it to read the desired `docs/agents/*.md` and apply that role. These OpenCode adapters do not register Codex-native subagents. |
| Claude Code | `CLAUDE.md` imports `AGENTS.md`. Project subagents in `.claude/agents/` read the canonical roles; ask explicitly to use the named subagent. Reviewer has read/search tools only; ask the implementing session to run checks it cannot execute. Restart/reload the host after agent changes as needed. |
| Gemini CLI / compatible Google tooling | `GEMINI.md` imports `AGENTS.md` where supported. Explicitly request the desired shared role; this does not assume automatic discovery of OpenCode agents. |
| Copilot | `.github/copilot-instructions.md` directs it to the shared rules and roles in clients that load repository instructions. Explicitly name the role. |
| ChatGPT web/app or another chat | Provide repository access or attach `AGENTS.md`, `docs/PROJECT_STATUS.md`, the desired role and relevant code/docs. Instruct the chat to read them. A GitHub connection alone does not guarantee automatic loading, repository write access or execution tools. |

Example prompts (usable with any assistant that can read the files):

> Read AGENTS.md, docs/PROJECT_STATUS.md and docs/agents/backend.md. Act as the
> backend specialist for this task: [task]. Inspect the actual implementation first.

> Read AGENTS.md, docs/PROJECT_STATUS.md and docs/agents/frontend.md. Act as the
> frontend specialist for [task], preserving the established design and behavior.

> Read AGENTS.md, docs/PROJECT_STATUS.md and docs/agents/reviewer.md. Review
> [diff/branch/files] without editing. Return actionable findings with evidence.

If the assistant lacks a file or tool, it must say so rather than invent a result.
Switching models in the same host retains that host's agent configuration;
switching hosts requires loading the shared files through the new host.
These files neither grant API/subscription access nor synchronize chat histories.

## Collaboration and handoff

Use one role or a sequence of roles according to the task. Do not start parallel
workers without the user's request. Backend and frontend agree on input/output,
error and authorization contracts before crossing the boundary. A handoff records:

1. Requested outcome and scope; branch/base commit.
2. Files changed and contract/schema implications.
3. Checks actually run, results and remaining evidence gaps.
4. Follow-up needed from the other role.

Reviewer assesses the diff independently when a separate session is available;
a model reviewing its own edits must identify it as self-review. Report concrete
findings, not a fabricated approval. A reviewer does not publish fixes or deploy.

## Publication

Commit these files with the project so every clone receives the same instructions.
For application changes, use the repository quality checks and requested GitHub
workflow; verify the Vercel commit after an authorized production publication.
Only reviewed schema changes require Supabase migrations; instructions are not
deployed into the database. Preserve the shared-project boundaries and the ledger
discrepancy documented in `docs/PROJECT_STATUS.md`.
