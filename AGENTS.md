# AGENTS.md — JobPilot AI

Shared instructions for any coding assistant working in this repository, regardless of model or provider. Tool-specific entry points reference this file; they do not replace it.

---

## Read This First

Before writing or changing anything, read `docs/PROJECT_STATUS.md` for the current implementation and verification limits, then:
1. `docs/SDD.md` — what this system is and why; early phase-status notes are historical.
2. `docs/DESIGN_NORMALIZATION_PLAN.md` — canonical visual/UX rules (if touching UI).
3. `docs/ARCHITECTURE.md` — where code goes.
4. `docs/DATABASE.md` — data model and target design; check actual definitions in `supabase/migrations/`.
5. `docs/SECURITY.md` — access rules; treat as non-negotiable.
6. `docs/AI_ARCHITECTURE.md` — if the task touches any AI capability.
7. `docs/TESTING.md` — what tests a change requires.
8. `docs/ROADMAP.md` — original delivery sequence and deferred product decisions, not a live feature inventory.

## Project Roles (model-independent)

Read `docs/AI_AGENTS.md`, then the relevant shared role before starting:

- **Backend:** `docs/agents/backend.md` — domain, actions, APIs, Supabase and integrations.
- **Frontend:** `docs/agents/frontend.md` — pages, components, accessibility, i18n and PWA.
- **Reviewer:** `docs/agents/reviewer.md` — evidence-based review without implementation edits.

In OpenCode these are selectable/delegatable through `.opencode/agents/`. Claude Code has thin adapters in `.claude/agents/`. Codex and other assistants can read the same role files explicitly. A Markdown role is an instruction contract, not a universal runtime permission system. Do not launch parallel agents unless requested; a single assistant can apply roles sequentially and must label a self-review honestly.

## Source-of-Truth Hierarchy

- **Visual/pixel questions** → Stitch project + `docs/STITCH_DESIGN_INVENTORY.md` + `docs/DESIGN_NORMALIZATION_PLAN.md`. Never invent a visual pattern the normalization plan doesn't define — extend the plan first if a genuinely new pattern is needed.
- **Current implementation** → `docs/PROJECT_STATUS.md`, the checked-out source and migrations. Deployment claims require live platform evidence; a migration file alone does not prove it was applied.
- **Behavioral/data/security requirements** → the engineering set and accepted ADRs. Older phase snapshots do not override newer feature documents. If requirements, code and live metadata disagree, report the discrepancy and update the relevant documentation with evidence; do not silently weaken a rule or describe target design as implemented.
- Where neither answers a question, that's a signal to ask the user, not to guess.

## Current Project State

The repository has progressed beyond Phase 2C/2D: authentication, career profiles, documents/PDF extraction, versioned CVs, owned-profile matching, job radar/link import, application packages, portfolio sync, mailbox integration and opt-in notification code exist. Read `docs/PROJECT_STATUS.md` and the relevant feature document for scope and limitations. PDF text extraction and template-based application generation are not LLM generation. A complete AI career-fact extraction/review UI and authenticated two-user E2E are not established by this inventory.

Work on the requested feature or correction without rebuilding existing functionality or implementing future roadmap items speculatively. Any new JobPilot migration must stay scoped to the `jobpilot` schema. This Supabase project is shared with other apps: never touch `public` or another app's schema, and never add a trigger to shared `auth.users`. Preserve existing, explicitly approved JobPilot document-storage policies. Never run a blind `supabase db push`, migration repair, reset or test suite against the shared project. Read `docs/DATABASE_RECONCILIATION.md` before database work.

GitHub `main` is connected to Vercel production (`jobpilot-ai`, team `vidal-renaos-projects`). Publishing and deploying require the user's request. After publication, verify CI, the deployed commit and production health; do not call a queued build a successful deployment. Documentation/agent changes require no database migration. Keep credentials in platform/local stores, not agent files or Git.

## Non-Negotiable Rules (do not implement around these)

1. **Multi-tenant isolation via RLS.** Every user-data table gets Row Level Security; application-layer filtering is never the only protection. New user-data tables must enable and force RLS. Some historical tables enable but do not force RLS; do not misrepresent the current catalog. See `docs/SECURITY.md` §1–§2.
2. **Master Career Profile is the only factual store.** Professional Profiles reference master rows by ID; never duplicate field values into a profile-specific copy. See `docs/DATABASE.md` §5.
3. **AI never writes directly to master data or final artifacts.** AI-produced professional facts, profile text and application claims pass through `ai_suggestions` and explicit approval. Job-posting parsing has the narrow provenance/correctability exception in `docs/AI_ARCHITECTURE.md` §2/§4.3. Deterministic rendering of approved facts and user-authored portfolio sync are not AI generation. Do not bypass the review gate for an actual AI pipeline.
4. **AI must never invent facts.** Grounding and gap-surfacing over guessing — see `docs/AI_ARCHITECTURE.md` §5.
5. **Explainable matching.** Match scores are never a bare LLM-invented number — see `docs/AI_ARCHITECTURE.md` §3.
6. **Provider-independent AI.** Only `lib/ai/providers/*` imports a vendor SDK. Feature code calls the internal adapter interface. See `docs/AI_ARCHITECTURE.md` §1.
7. **Business logic outside UI components.** UI calls Server Actions → `lib/domain/*`. No Supabase or AI provider calls inside `components/`.
8. **Strict TypeScript.** No `any`, no `as unknown`, no silencing the type checker to make something compile.
9. **Schema changes are migrations only.** No manual database edits, ever, including in local dev shortcuts that might get copied to a real environment.
10. **No privileged secrets in client code.** Service-role key and AI provider keys are server-only — see `docs/SECURITY.md` §5, §9. If you're about to reference `SUPABASE_SERVICE_ROLE_KEY` or a provider API key outside `lib/supabase/admin.ts` / `lib/ai/providers/*`, stop.
11. **Security-sensitive changes are escalated, not routed around.** New service-role-backed endpoints, RLS policy relaxations, or storage-policy changes need explicit sign-off — do not add a workaround endpoint to avoid a blocker.

## Working Conventions

- Keep this repository's instructions self-contained. A machine-specific parent `CLAUDE.md` is not a portable dependency. Follow strict typing, existing layering, design tokens and the privacy requirements documented here. If additional workspace rules are actually loaded by the host, follow them without assuming they exist on another machine.
- No over-engineering: build the abstraction the current phase needs, not the one a future phase might.
- Every new table needs: a migration, an RLS policy (both allow and deny tested per `docs/TESTING.md` §4), and an update to `docs/DATABASE.md` if the shape differs from what's proposed there.
- Every new AI pipeline needs: a place in `docs/AI_ARCHITECTURE.md`'s pipeline separation (§4), and AI contract tests per `docs/TESTING.md` §6 proving the review gate isn't bypassed.
- If a task requires deviating from these docs, update the doc in the same change — don't let code and documentation drift apart silently.

## When Unsure

Ask. Especially for anything in a doc's "open questions" section (`docs/DATABASE.md` §12, `docs/SECURITY.md` retention/legal items, `docs/ROADMAP.md` Phase 8 candidates) — these are explicitly unresolved and not yours to decide unilaterally.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
