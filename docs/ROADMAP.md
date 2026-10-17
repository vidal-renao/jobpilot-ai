> Current implementation: read [Project status](PROJECT_STATUS.md). This document preserves the original phase sequence and historical completion evidence, plus target/deferred work. Features have since shipped across several phases; unchecked historical items are not reliable evidence that a feature is absent. Use source, migrations and the current feature docs before planning work.

# JobPilot AI — Roadmap

> Current evidence (2026-09-26): see [Database reconciliation](DATABASE_RECONCILIATION.md).
> Earlier phase-status statements below are historical, not a certification of
> current production behavior. Matching, documents, AI integrity and dependencies
> still have open blockers. The offline replay does not certify authenticated E2E.

> Sequencing for turning the engineering foundation into a working product. Phases are dependency-ordered, not calendar-committed.
> MVP decisions affecting this roadmap are recorded in `docs/ADR.md` (all six ADRs) — this document reflects them.

---

## Phase 0 — Engineering Foundation (complete)

**Status: complete.** All exit criteria met — see below.

- [x] Stitch visual audit (`docs/STITCH_DESIGN_INVENTORY.md`)
- [x] Design normalization plan (`docs/DESIGN_NORMALIZATION_PLAN.md`)
- [x] Canonical navigation + Profile sections approved (product decision)
- [x] Mobile functional-parity principle approved (product decision)
- [x] System design, architecture, database, security, AI architecture, testing docs (this set)
- [x] Six MVP architecture decisions approved and recorded (`docs/ADR.md`): skills/taxonomy, CV rendering, match recomputation, background jobs, data retention, upload security
- [x] `DATABASE.md` §12 open questions resolved by ADR-001/002/003 (remaining items are implementation details, not blockers)
- [x] Next.js project scaffold — **complete** (Phase 1A, see below)
- [x] Supabase project **approved** (project ref `upuhppsbolpdpaighzfq`, region `eu-central-2`, dedicated schema `jobpilot` — see `ARCHITECTURE.md` §8) — `jobpilot` schema exists and is empty; connecting application code to it is Phase 1B, not yet done.

**Remaining non-blocking items** (do not gate Phase 1, tracked for later phases):
- Exact retention periods require product/legal approval before general availability (ADR-005, `SECURITY.md` §8) — blocks Phase 7 launch readiness, not Phase 1.
- `documents.status = quarantined` review workflow is not yet designed (`DATABASE.md` §12.5) — not needed until malware scanning is integrated, post-MVP.
- `cv_templates` template-definition format (layout DSL vs. hardcoded components) is a Phase 4 implementation choice (ADR-002), not a Phase 0/1 blocker.

**Exit criteria**: this document set reviewed and approved; no unresolved "Needs product decision" item blocks Phase 1 scaffolding. **Met** — Phase 0 is closed.

---

## Phase 1 — Application Foundation (historical)

Phase 1 is split into two sub-phases: **1A** (scaffolding, complete) and **1B** (Supabase integration, next).

### Phase 1A — Scaffolding & Repository — **COMPLETE**

- [x] Next.js 16.3.1 App Router project initialized (React 19.2.8, TypeScript strict, Tailwind CSS 4, ESLint, `src/` directory) per `ARCHITECTURE.md` §2 folder structure — target layout still being built out incrementally, base scaffold is in place.
- [x] Private GitHub repository created: [`vidal-renao/jobpilot-ai`](https://github.com/vidal-renao/jobpilot-ai), `main` branch active.
- [x] Secrets hardened before first push (Stitch MCP key removed from tracked files, `.gitignore` covers env files and local Claude settings).
- [x] `npm install`, lint, typecheck, and production build all verified passing.
- [x] Foundation commit pushed: `50e0d9710c32d31bb1aa9a91577ae57ef51563b9`.

**Exit criteria met**: a clean, buildable Next.js 16 app exists in version control, with the Phase 0 documentation set preserved alongside it. No Stitch screens implemented yet, no Supabase connection yet, no Vercel deployment yet — those are explicitly out of scope for 1A.

### Phase 1B — Supabase Integration & Identity — **COMPLETE** (infra layer)

- [x] Installed `@supabase/supabase-js` (2.112.3) and `@supabase/ssr` (0.12.4), pinned in `package-lock.json`.
- [x] Connected the app to the already-approved Supabase project (`ARCHITECTURE.md` §8: ref `upuhppsbolpdpaighzfq`, region `eu-central-2`, schema `jobpilot`) — `.env.local` (gitignored) holds the real project URL + publishable key; `.env.example` documents the current variable names.
- [x] Built `src/lib/supabase/{schema.ts, client.ts, server.ts, proxy.ts}` — browser client, server client, and session-refresh logic, all schema-scoped to `jobpilot`. No `admin.ts` created (no service-role use case exists yet, per `SECURITY.md` §5).
- [x] Implemented session-refresh cookie handling via `src/proxy.ts`, using Next.js 16's current **Proxy** convention (the renamed, non-deprecated replacement for `middleware.ts`) and `supabase.auth.getClaims()` (not `getSession()`) per current Supabase docs.
- [x] Created `jobpilot.profiles` table via migration `jobpilot_phase1b_create_profiles` — RLS enabled + forced, `SELECT`/`INSERT`/`UPDATE` policies scoped to `auth.uid()`, `UPDATE` uses both `USING` and `WITH CHECK`, no `SECURITY DEFINER` workaround, no DELETE policy (soft-delete only). See `DATABASE.md` §3.
- [x] Verified with 8 positive/negative authorization tests (anonymous denial, own-row access, cross-tenant denial on SELECT/UPDATE, ownership-spoof blocked, RLS enabled+forced) — all passed, self-cleaning (transactional rollback, no data persisted). See `SECURITY.md` §2.
- [x] Ran Supabase security advisors after the migration — no new findings caused by JobPilot's change (one pre-existing, project-wide `auth_leaked_password_protection` warning is unrelated to this table).
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run build` all pass.
- [ ] **Manual step still required, blocks Data API reachability**: add `jobpilot` to **Exposed schemas** in the Supabase Dashboard (Project Settings → API) — not done via SQL/MCP because this project is shared with other apps and the setting is a single project-global value (see `ARCHITECTURE.md` §8, `SECURITY.md` §1).
- [ ] Not built in this sub-phase (deferred, no Stitch screens implemented yet per this phase's scope): signup/login/password-reset UI, `components/ui` primitives, `AppSidebar`/`AppTopbar`/bottom-tab-bar. These remain Phase 1B/2 UI work, tracked separately from the infra layer above.

**Exit criteria** (infra layer): the app is connected to Supabase, the multi-user RLS architecture is proven end-to-end on a real table, and all local checks pass. **Met**, with the Dashboard "Exposed schemas" step flagged as an explicit follow-up before any UI can actually query `jobpilot` data at runtime. The original exit criteria's UI portion (sign up, log in, see a Dashboard shell) is deferred to the UI work above.

---

## Phase 2A — Application Shell & Design System — **COMPLETE**

- [x] Design tokens locked as code: `src/app/globals.css` (Tailwind v4 `@theme` — colors, typography scale, radius) + `src/lib/design-tokens/theme.ts` (typed mirror for JS/TS logic — status/match-score color maps, spacing-scale documentation, layout constants). Built from the literal Stitch tokens, not the descriptive prose (`DESIGN_NORMALIZATION_PLAN.md` §17).
- [x] `components/ui` primitives: `button`, `input`, `card`, `icon` (Material Symbols wrapper), `badge-status`, `badge-match-score`, `skeleton`, `empty-state`, `error-state`. No `toast.tsx` yet — nothing triggers one this phase.
- [x] Canonical navigation implemented in one place (`src/lib/navigation/nav-config.ts`): desktop sidebar (Dashboard, Jobs, Applications, Documents, Profile; Help/Settings in footer) and mobile bottom tab bar (Home, Profile, Jobs, Applications, More — see `DESIGN_NORMALIZATION_PLAN.md` §3's superseded-mobile-set note).
- [x] `components/sections`: `app-sidebar`, `app-topbar` (with Professional Profile selector, notification-bell placeholder, avatar/user-menu placeholder), `bottom-tab-bar`, `section-header`, and `app-shell` composing them — single `lg:` structural breakpoint (`DESIGN_NORMALIZATION_PLAN.md` §14).
- [x] Dashboard screen implemented (`src/app/(dashboard)/page.tsx`) — the only Stitch screen built this phase (`docs/STITCH_DESIGN_INVENTORY.md` §1, "JobPilot AI Dashboard"): greeting, AI insight banner, 4 metrics, profile strength, professional profiles, best job matches, recent applications. All static demo data (`src/lib/demo-data/dashboard.ts`) — no backend persistence, no Supabase domain CRUD.
- [x] Placeholder pages for every other nav destination (`jobs`, `applications`, `documents`, `profile`, `help`, `settings`, `more`) so every link resolves instead of 404ing, without building the feature itself.
- [x] No login/register screens built — Stitch has none to build against (`docs/STITCH_DESIGN_INVENTORY.md` §1 "Flows NOT covered"); inventing one was explicitly out of scope. The Supabase Auth client/session layer from Phase 1B is otherwise unchanged and ready.
- [x] Vitest + React Testing Library wired up (`vitest.config.mts`, `vitest.setup.ts`) — 28 smoke/rendering tests across UI primitives, nav config, and the sidebar/tab-bar components (`TESTING.md` intro).
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test` all pass.

**Exit criteria**: an authenticated-shell shell (sidebar/topbar on desktop, bottom-tab-bar on mobile) renders the Dashboard with realistic demo data, on both desktop and mobile viewports, using only the canonical design system — no Jobs/Applications/Documents CRUD, matching, or AI yet. **Met.**

---

## Phase 2B — First Vercel Deployment & Production Smoke Test — **COMPLETE**

- [x] Pre-deploy verification: `git status` clean, `main` pushed, `npm run test` (28/28), `npm run lint`, `npx tsc --noEmit`, `npm run build` all pass.
- [x] **Fixed a real mobile responsive defect** found during pre-deploy mobile verification (390px viewport, simulated via a same-origin iframe since window-resize automation didn't affect the actual viewport in-session): the top bar's right-side cluster (Professional Profile selector + bell + settings + divider + avatar) overflowed the viewport by ~41px. Fixed by making the Settings icon-link/divider desktop-only and moving the Professional Profile selector to its own full-width row on mobile — confirmed via direct `scrollWidth`/`clientWidth` measurement (now equal) and a live dropdown-open test. See `src/components/sections/app-topbar.tsx`.
- [x] **Fixed a real icon-rendering defect** found during production smoke testing: Material Symbols' ligature substitution (rendering the literal text "dashboard" as a glyph) did not reliably occur. Switched `src/components/ui/icon.tsx` to render the Unicode codepoint directly — Google's own recommended production approach, robust regardless of ligature-substitution quirks.
- [x] Vercel project created and linked: **`jobpilot-ai`** (team `vidal-renaos-projects`), GitHub repo `vidal-renao/jobpilot-ai` connected (via Vercel CLI — the equivalent MCP tool call hit a 403 permission error, likely the Vercel GitHub App needing repo authorization; the CLI path worked and connected it successfully, so no outstanding gap here).
- [x] Environment variables configured for Production only: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_DB_SCHEMA`. No service-role key, no AI provider keys, no `NEXT_PUBLIC_APP_URL` (not referenced anywhere in `src/` yet — not added, per "no unused future secrets").
- [x] Deployed to production twice (once pre-fix, once post-fix): **https://jobpilot-ai-lake.vercel.app**.
- [x] Smoke-tested all 8 routes (`/`, `/jobs`, `/applications`, `/documents`, `/profile`, `/help`, `/settings`, `/more`) — all return HTTP 200; Dashboard renders with full demo data; desktop nav confirmed working in-browser.
- [x] Security check: no `service_role`/`sb_secret`/Stitch-key strings found in the rendered HTML or any served JS chunk (grep scan); Vercel env vars for Production contain only the 3 public variables above; local repo `git status` clean throughout.
- [x] Mobile rendering re-verified locally (same committed code) after the responsive fix: no horizontal overflow, sidebar hidden, bottom tab bar visible with the 5 canonical items, Dashboard cards stack into a single column, Professional Profile selector visible and confirmed clickable/functional.

**Exit criteria**: the app shell + Dashboard are live on a real Vercel production URL, reachable, and free of the responsive/icon defects found during verification. **Met.** Known follow-up: no automated E2E/visual-regression check runs against production yet (still Phase 7 scope, `TESTING.md` §7).

---

## Phase 2C — Master Career Profile — **COMPLETE**

- [x] Migration `jobpilot_phase2c_master_career_profile` (version `20260820191629`): `master_personal_info`, `master_work_experiences`, `master_education`, `master_certifications`, `master_skills`, `master_languages`, `professional_profiles`, and junction tables `pp_work_experiences`, `pp_education`, `pp_certifications`, `pp_languages`, `pp_skills` — all with RLS enabled + forced, `updated_at` triggers, and least-privilege grants (`docs/DATABASE.md` §4–§5). Applied to the remote project via Supabase MCP on 2026-08-20 and mirrored into `supabase/migrations/` for version control.
- [x] Minimal sign-in/sign-up screen (`src/app/login/page.tsx`) — Supabase Auth email/password, built from existing UI primitives only (no Stitch screen exists for this flow). `src/lib/supabase/proxy.ts` now redirects unauthenticated requests to `/login` and signed-in requests away from it, so Master Career Profile CRUD always runs against a real `auth.uid()`.
- [x] CRUD UI for 7 of the 8 approved Profile sections — Personal Information, Professional Profiles (list + per-profile editor at `/profile/professional-profiles/[id]`), Work Experience, Skills, Education, Certifications, Languages — via `src/lib/navigation/nav-config.ts`'s new `PROFILE_NAV` and a shared `ProfileLayout`. CVs remains a placeholder (Phase 4 scope, generation not yet built).
- [x] Professional Profile editor lets a user include/exclude and order each master record per profile via the `pp_*` junction tables — selections only, master field values are never copied (`docs/DATABASE.md` §5).
- [x] Zod validation schemas for every master entity (`src/lib/validations/career-profile.ts`) — sole source of truth for input shape at the Server Action boundary.
- [x] Layering: `app/(dashboard)/profile/**/actions.ts` (Server Actions, thin) → `src/lib/domain/career-profile/*` + `src/lib/domain/professional-profile/index.ts` (queries, `requireUserId()` re-derives the session server-side on every call) → Supabase. Shared `ActionResult`/`DomainError` types (`src/lib/domain/shared/`) keep raw Postgres errors out of the UI layer.
- [x] Master tables carry `source`/`source_suggestion_id` columns already, ahead of Phase 3's AI review gate — no re-migration needed when extraction lands.
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run test` (28/28), `npm run build` all pass.
- [x] RLS test coverage for all 12 Phase 2C tables (`TESTING.md` §4, `SECURITY.md` §2): `supabase/tests/phase2c_rls_isolation.test.sql`, extending the Phase 1B verification method. **69/69 assertions passed** on 2026-08-27 — RLS enabled+forced confirmed on every table; owner CRUD confirmed for all 6 master tables and `professional_profiles`; cross-tenant SELECT/UPDATE/spoofed-INSERT all confirmed blocked; every `pp_*` junction table's ownership-chain policy confirmed to require *both* the profile and the referenced master row to belong to the caller, in both directions, plus cross-tenant SELECT/UPDATE/DELETE on the junction row itself confirmed blocked; anonymous access confirmed denied. Zero cross-tenant leaks found; no defect required a policy change.
- [ ] Remaining gap (non-blocking, tracked): the RLS verification above is a repeatable SQL script, not yet wired into `npm run test`/CI — that requires a local Supabase CLI/Docker stack per `TESTING.md` §9, which is not yet provisioned for this repo. Re-run the script by hand after any future change to a Phase 2C policy until that infrastructure exists.

**Exit criteria**: a user can fully populate their Master Career Profile by hand, with no AI involvement yet — this validates the data model before AI complexity is layered on. **Met**, including the RLS isolation verification.

---

## Phase 2D — Documentation & Architecture Sync — **COMPLETE**

Short, code-free alignment phase — no new features, no Supabase changes, no migrations, no production behavior change. Purpose: bring `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/AI_ARCHITECTURE.md`, and this roadmap into agreement with the real state of the code and database after Phase 2C, and resolve one substantive contradiction, before AI work (Phase 3) begins.

- [x] `docs/ARCHITECTURE.md` §2 rewritten: every path now tagged IMPLEMENTED / APPROVED TARGET-STATE / FUTURE-DEFERRED, reflecting the real Phase 2C tree (`src/app/login/`, `src/lib/domain/`, `src/lib/validations/`, `src/app/(dashboard)/profile/**`, `profile-nav.tsx`, `modal.tsx`).
- [x] `docs/DATABASE.md` no longer states the `jobpilot` schema is empty. All 12 Phase 1B/2C tables marked **IMPLEMENTED**; every other table in the design (`documents`, `ai_suggestions`, `cv_templates`, `cvs`, `jobs`, `job_matches`, `applications`, `application_events`, `cover_letters`, `embeddings`, `audit_log`, `skill_taxonomy`) marked **APPROVED / NOT YET IMPLEMENTED**.
- [x] Resolved a real contradiction in `docs/AI_ARCHITECTURE.md`: §2 previously listed "job parsing" as something that lands in `ai_suggestions`, while §4.3 said job parsing writes directly to `jobs.parsed_requirements`. `docs/DATABASE.md` §9's `ai_suggestions.kind` enum also still listed `job_parsing`. Fixed to one definitive rule (`AI_ARCHITECTURE.md` §2/§4.3): user-fact-shaped AI output always uses the review gate; job-posting parsing writes directly to `jobs` but must preserve provenance (manual vs. AI-parsed vs. AI-parsed-then-corrected, plus parser traceability when applicable), always display as AI-parsed, remain user-correctable, feed matching only from the stored/corrected value, and never touch Master Career Profile data. The exact provenance modeling is deliberately left open, decided in Phase 5A with the real `jobs` migration, not fixed prematurely here. `ai_suggestions.kind` no longer lists `job_parsing`.
- [x] This roadmap corrected: Phase 4 no longer re-plans creating `professional_profiles`/junction tables (done in Phase 2C) — refocused on CV Studio. Phase 5 split into 5A/5B for clarity (dependencies unchanged).
- [x] No ADR was modified — all 6 (`docs/ADR.md`) remain as accepted; the job-parsing fix above required no ADR change.
- [x] Verification: `npm run lint`, `npx tsc --noEmit`, `npm run test` (28/28), `npm run build` all re-run and pass, confirming this phase touched no application behavior. No file under `src/`, `supabase/migrations/`, or dependency manifests changed.

**Exit criteria**: the document set agrees with the real codebase and database, the job-parsing/review-gate contradiction has one definitive resolution referenced consistently across documents, and Phase 3 can begin without inheriting stale assumptions. **Met.**

---

## Phase 3 — Document Upload & AI Extraction (Review Gate)

- `documents` table implementing the full upload trust state machine (`uploaded → validating → validated → processing → parsed`, plus `rejected`/`quarantined`) + Storage bucket + upload flow (ADR-006, `SECURITY.md` §3, §6).
- File validation (type allowlist, MIME detection, extension cross-check, size limit, server-generated storage paths) implemented and enforced **before** any AI pipeline is reachable.
- `lib/jobs/dispatch.ts` job-dispatch interface + first Supabase Edge Function (document validation/parsing pipeline) — ADR-004.
- Document Parsing + CV Parsing pipelines (`AI_ARCHITECTURE.md` §4.1–4.2), gated on `validated`/`processing` status.
- Skill normalization (display/normalized/slug) applied to extracted skill suggestions — ADR-001.
- `ai_suggestions` table + review UI (approve / edit-and-approve / reject).
- AI contract tests proving the review gate cannot be bypassed, and that AI parsing cannot be invoked on an unvalidated document (`TESTING.md` §6).

**Exit criteria**: a user can upload an existing resume, review AI-extracted facts, and selectively approve them into their Master Career Profile — the core anti-hallucination architecture is proven end-to-end, and the upload trust model is proven end-to-end (a malformed/disallowed file is rejected before ever reaching AI parsing).

---

## Phase 4 — CV Studio: CV Generation & Tailoring

**Professional Profiles and their junction tables (`pp_work_experiences`, `pp_skills`, `pp_education`, `pp_certifications`, `pp_languages`) already exist — built and RLS-verified in Phase 2C.** This phase does not re-plan or rebuild them; it consumes them as an existing input. Phase 4 is scoped entirely to turning a Professional Profile's selected/ordered master data into a generated CV.

- `cv_templates` table + at least one MVP template (React/HTML) — architecture fixed by ADR-002; specific PDF export tooling chosen here as an implementation detail.
- `lib/cv/render.ts`: structured `snapshot` (resolved from a Professional Profile's current selections, per `DATABASE.md` §5) + `template_id` → PDF export.
- `cvs` table, Storage, versioning — a CV is generated, never edited in place; a correction to underlying data produces a new version.
- CV Studio UI: preview, template selection, generate, download, version history per Professional Profile.
- AI-assisted emphasis/bullet phrasing suggestions (writing to `pp_*.emphasis_override` candidates), review-gated through `ai_suggestions` (`AI_ARCHITECTURE.md` §2 scope A) — this is new AI surface in this phase, distinct from the CV rendering pipeline itself, which touches no AI.

**Exit criteria**: a user can generate a downloadable CV from an existing Professional Profile, with the underlying structured content re-renderable through a different template without re-collecting data, and can review/approve AI-suggested tailoring before it's applied.

---

## Phase 5A — Jobs & Job Intelligence

- `jobs` table + Add Job flow (manual entry + URL parse).
- Job Parsing pipeline (`AI_ARCHITECTURE.md` §4.3) — writes directly to `jobs.parsed_requirements`, shown as AI-parsed, user-correctable, never routed through `ai_suggestions` and never touching Master Career Profile data (the definitive rule fixed in Phase 2D). Design the actual provenance modeling (manual vs. AI-parsed vs. AI-parsed-then-corrected, plus parser traceability) as part of this phase's `jobs` migration — deliberately left unfixed in Phase 2D.

**Exit criteria**: a user can add a job (manually or by URL), see its AI-parsed requirements clearly marked as such, and correct them — this is the input matching in Phase 5B consumes.

---

## Phase 5B — Matching & Apply Wizard

- Deterministic matching engine (`job_matches` table, `is_stale`/`invalidated_at` columns) + on-demand recomputation trigger + staleness-invalidation hooks on the relevant write paths (master data, profile selections, job requirements) — ADR-003.
- Separate, optional explanation-generation step (§3.5), invoked only when the UI needs it, not bundled into every recompute.
- Cover Letter generation pipeline, review-gated.
- 4-step Apply wizard (desktop + mobile, shared `ApplyStepper`, per `DESIGN_NORMALIZATION_PLAN.md` §3/§14) — wizard entry triggers a fresh recompute if the current match is stale.
- `applications` + `application_events` (append-only) + Applications Tracker UI.

**Exit criteria**: a user can see an explainable match score for a job added in 5A, run the apply wizard, and track the resulting application status — the full flagship journey works (E2E test #4 in `TESTING.md` §7). Editing master data or profile selections correctly marks existing matches stale without triggering unsolicited recomputation.

---

## Phase 6 — Semantic Search & Matching Enhancement

- `embeddings` table + pgvector setup.
- Embedding generation for master data + job requirements (`AI_ARCHITECTURE.md` §4.6).
- Blend semantic similarity into match scoring as a bounded secondary signal (§3.4).
- Optional: "similar jobs" search.

**Exit criteria**: matching quality measurably improves on conceptually-related-but-differently-worded cases without degrading explainability.

---

## Phase 7 — Compliance, Lifecycle & Hardening

- **Blocking prerequisite**: product/legal approval of exact retention periods (ADR-005) — soft-delete purge window, rejected-`ai_suggestions` purge window, `audit_log` legal retention. No purge job ships with placeholder numbers.
- Data export (self-service, `SECURITY.md` §8) — required before general availability.
- Account deletion cascade + audit anonymization.
- Retention window automation (purge job for soft-deleted content, rejected `ai_suggestions`, superseded generated artifacts) — built against the approved periods above, configuration-driven per ADR-005, not hardcoded.
- Malware scanning integration for uploads, using the reserved slot in the upload trust model between `validated` and `processing` (ADR-006) — `documents.status = quarantined` becomes reachable in practice once this ships.
- Accessibility audit against `DESIGN_NORMALIZATION_PLAN.md` §15 baseline (automated + manual pass).
- Load/security review before public launch.

**Exit criteria**: DSG/nDSG compliance checklist satisfied; retention periods approved and enforced (not placeholders); accessibility baseline met; ready for general availability.

---

## Phase 8 — Post-Launch Candidates (not committed)

- Payments/billing (explicitly out of scope until a product decision is made — `SDD.md` §5).
- Public/shareable profile pages (would require new, narrowly-scoped RLS policies — not a relaxation of existing ones).
- Employer-facing surface (would be a distinct product surface, not an extension of this one).
- Multi-provider AI routing (architecture already supports it — `AI_ARCHITECTURE.md` §8 — not scheduled).
- Team/mentor sharing features (would require new authorization model — `TESTING.md` §5 flags this as untested territory today).

---

## Dependency Notes

- Phase 2C must precede Phase 3 (extraction needs somewhere reviewable to land — the master tables and their `source`/`source_suggestion_id` columns). Phase 2A (app shell) and 2B (deployment) have no data-model dependency and could in principle run in parallel with 2C, but were completed first in practice. Phase 2D depends only on Phase 2C being complete (it documents that state) and must precede Phase 3 (no AI work should start against a stale document set).
- Phase 3's review-gate architecture (`ai_suggestions`) is reused as-is by Phases 4 and 5B (emphasis suggestions, cover letters) — it is built once, generically, in Phase 3, not rebuilt per feature. Phase 5A's job parsing deliberately does **not** reuse `ai_suggestions` — see `AI_ARCHITECTURE.md` §2/§4.3.
- Phase 4 depends on Phase 2C's Professional Profiles existing (it consumes them, it does not create them) — it does **not** depend on Phase 3, since CV generation from user-entered master data doesn't require AI extraction to exist first.
- Phase 5B's matching engine depends on Phase 4's CV Studio only insofar as an Apply-wizard step attaches a generated CV — the matching/scoring core itself depends on Phase 2C's Professional Profiles (matching is always scoped to a profile, not the raw master data) and Phase 5A's job data, not on Phase 4.
- Phase 6 is additive and can be deferred without blocking Phase 5B's core value proposition — structural matching alone is functional.
