# AGENTS.md — JobPilot AI

Instructions for any AI coding agent (Claude Code, Cursor, Copilot, etc.) working in this repository.

---

## Read This First

Before writing or changing anything, read in this order:
1. `docs/SDD.md` — what this system is and why.
2. `docs/DESIGN_NORMALIZATION_PLAN.md` — canonical visual/UX rules (if touching UI).
3. `docs/ARCHITECTURE.md` — where code goes.
4. `docs/DATABASE.md` — the data model (proposal until migrations exist).
5. `docs/SECURITY.md` — access rules; treat as non-negotiable.
6. `docs/AI_ARCHITECTURE.md` — if the task touches any AI capability.
7. `docs/TESTING.md` — what tests a change requires.
8. `docs/ROADMAP.md` — what phase we're in, what's in/out of scope right now.

## Source-of-Truth Hierarchy

- **Visual/pixel questions** → Stitch project + `docs/STITCH_DESIGN_INVENTORY.md` + `docs/DESIGN_NORMALIZATION_PLAN.md`. Never invent a visual pattern the normalization plan doesn't define — extend the plan first if a genuinely new pattern is needed.
- **Behavioral/data/security questions** → the `docs/` engineering set. If code and docs disagree, the docs are right and the code has a bug — flag it, don't silently follow the code.
- Where neither answers a question, that's a signal to ask the user, not to guess.

## Current Project Phase

**Phase 1 — Application Foundation** (Phase 0 complete, Phase 1A complete, Phase 1B — Supabase integration infra layer — complete). The Next.js 16.3.1 app is scaffolded and pushed to the private GitHub repo `vidal-renao/jobpilot-ai` (`main`). It is now connected to the approved Supabase project (`docs/ARCHITECTURE.md` §8), with `src/lib/supabase/{schema.ts,client.ts,server.ts,proxy.ts}` implemented, `src/proxy.ts` handling session refresh, and the first table (`jobpilot.profiles`, RLS enabled+forced, tested) live via migration `jobpilot_phase1b_create_profiles`. No `admin.ts`/service-role client exists — do not add one speculatively. One manual step remains before the app can query `jobpilot` at runtime: `jobpilot` must be added to Exposed Schemas in the Supabase Dashboard (`docs/ARCHITECTURE.md` §8) — this cannot be done via SQL/MCP because the project is shared with other apps. No auth UI, no Stitch screens, no Vercel deployment exist yet. Check `docs/ROADMAP.md` for the live phase status before assuming any of that has changed — update this note if it has.

Do not implement Stitch screens, add a service-role/admin Supabase client, or deploy to Vercel unless the user has explicitly asked for that specific step. Any new JobPilot migration must stay scoped to the `jobpilot` schema — this Supabase project is shared with other apps; never touch `public` or another app's schema, and never add a trigger to the shared `auth.users` table (it already has another app's trigger on it).

## Non-Negotiable Rules (do not implement around these)

1. **Multi-tenant isolation via RLS.** Every user-data table gets Row Level Security; application-layer filtering is never the only protection. See `docs/SECURITY.md` §1–§2.
2. **Master Career Profile is the only factual store.** Professional Profiles reference master rows by ID; never duplicate field values into a profile-specific copy. See `docs/DATABASE.md` §5.
3. **AI never writes directly to master data or final artifacts.** Every AI extraction/generation lands in the `ai_suggestions` review queue first. See `docs/AI_ARCHITECTURE.md` §2. A PR that lets an AI pipeline bypass this queue is a bug, not a shortcut.
4. **AI must never invent facts.** Grounding and gap-surfacing over guessing — see `docs/AI_ARCHITECTURE.md` §5.
5. **Explainable matching.** Match scores are never a bare LLM-invented number — see `docs/AI_ARCHITECTURE.md` §3.
6. **Provider-independent AI.** Only `lib/ai/providers/*` imports a vendor SDK. Feature code calls the internal adapter interface. See `docs/AI_ARCHITECTURE.md` §1.
7. **Business logic outside UI components.** UI calls Server Actions → `lib/domain/*`. No Supabase or AI provider calls inside `components/`.
8. **Strict TypeScript.** No `any`, no `as unknown`, no silencing the type checker to make something compile.
9. **Schema changes are migrations only.** No manual database edits, ever, including in local dev shortcuts that might get copied to a real environment.
10. **No privileged secrets in client code.** Service-role key and AI provider keys are server-only — see `docs/SECURITY.md` §5, §9. If you're about to reference `SUPABASE_SERVICE_ROLE_KEY` or a provider API key outside `lib/supabase/admin.ts` / `lib/ai/providers/*`, stop.
11. **Security-sensitive changes are escalated, not routed around.** New service-role-backed endpoints, RLS policy relaxations, or storage-policy changes need explicit sign-off — do not add a workaround endpoint to avoid a blocker.

## Working Conventions

- Follow the VIDAL ECOSYSTEM master engineering standard (parent `CLAUDE.md`) for stack, style, and Swiss DSG/nDSG compliance rules — this project's `CLAUDE.md` adds specifics, it doesn't replace the master standard.
- No over-engineering: build the abstraction the current phase needs, not the one a future phase might.
- Every new table needs: a migration, an RLS policy (both allow and deny tested per `docs/TESTING.md` §4), and an update to `docs/DATABASE.md` if the shape differs from what's proposed there.
- Every new AI pipeline needs: a place in `docs/AI_ARCHITECTURE.md`'s pipeline separation (§4), and AI contract tests per `docs/TESTING.md` §6 proving the review gate isn't bypassed.
- If a task requires deviating from these docs, update the doc in the same change — don't let code and documentation drift apart silently.

## When Unsure

Ask. Especially for anything in a doc's "open questions" section (`docs/DATABASE.md` §12, `docs/SECURITY.md` retention/legal items, `docs/ROADMAP.md` Phase 8 candidates) — these are explicitly unresolved and not yours to decide unilaterally.
