> Current implementation (2026-09-26): see [Multiuser release](MULTIUSER_RELEASE.md). It supersedes historical global-matching and demo-profile behavior below. Deployment evidence is recorded separately.

# JobPilot AI — Architecture

> Email-link access (2026-09-28): `lib/supabase/email-link.ts` requests a
> passwordless login for an existing shared Auth account; `/auth/confirm`
> establishes the normal cookie session. See [Shared authentication](SHARED_AUTH.md).

> Current evidence (2026-09-26): see [Database reconciliation](DATABASE_RECONCILIATION.md).
> Earlier phase-status statements below are historical, not a certification of
> current production behavior. Matching, documents, AI integrity and dependencies
> still have open blockers. The offline replay does not certify authenticated E2E.

> Engineering source of truth for how the system is built. Pairs with `docs/DATABASE.md` (data), `docs/SECURITY.md` (access rules), `docs/AI_ARCHITECTURE.md` (AI subsystem).
> Status: Phase 2C complete. The Next.js app is initialized (Phase 1A), connected to Supabase with a first RLS-protected table (Phase 1B), has an app shell + Dashboard (Phase 2A), is live in production on Vercel (Phase 2B), and now has a working login flow plus a full Master Career Profile + Professional Profiles domain (Phase 2C — see `ROADMAP.md`). This document's target folder structure (§2) is being built out incrementally as features land, not yet complete end-to-end — §2 below marks exactly which parts are implemented as of Phase 2C, distinct from approved target-state and still-future paths.
> MVP decisions affecting this document are recorded in `docs/ADR.md` (ADR-002 CV rendering, ADR-004 background processing) — this document reflects those decisions.

---

## 1. Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16.3.1 (App Router, Turbopack) | scaffolded in Phase 1A, matches VIDAL ECOSYSTEM master standard |
| UI library | React 19.2.8 | |
| Language | TypeScript, strict mode | no `any`, no `as unknown` |
| Database | Supabase (PostgreSQL) | RLS on every user-data table |
| Auth | Supabase Auth | **implemented (Phase 2C)**: minimal email/password sign-in/sign-up at `src/app/login/page.tsx`, gating the app via `src/lib/supabase/proxy.ts`'s redirect logic. OAuth providers are future/deferred — no OAuth provider is configured. |
| File storage | Supabase Storage | private buckets, signed URLs |
| AI | Provider-independent layer (`lib/ai`), default provider Anthropic Claude | see `AI_ARCHITECTURE.md` |
| Vector search | PostgreSQL `pgvector` extension via Supabase | embeddings for semantic matching |
| Deployment | Vercel | **live in production** (Phase 2B): project `jobpilot-ai`, team `vidal-renaos-projects`, https://jobpilot-ai-lake.vercel.app. GitHub repo connected for future auto-deploys; preview deployments per PR not yet exercised |
| i18n | `next-intl` (ES / DE / EN) | UI chrome only, not AI-generated content |
| Styling | Tailwind CSS v4 | tokens sourced from `DESIGN_NORMALIZATION_PLAN.md` |
| Animation | Framer Motion 12 | per master standard |

---

## 2. Folder Structure — Implemented vs. Target-State vs. Future

> The scaffold uses a `src/` directory (Phase 1A). Everything below sits under `src/`, e.g. `src/app/`, `src/lib/`, `src/proxy.ts`. Every line is tagged:
> - **IMPLEMENTED** — exists in the codebase today, exactly as shown (phase noted).
> - **APPROVED TARGET-STATE** — architecturally decided (often by an ADR), not yet built; the path/shape shown is what will be built, not a guess.
> - **FUTURE / DEFERRED** — a later-phase concept, shape not finalized, do not scaffold speculatively.
>
> **Deviation from the original target still in effect**: the app shell lives directly at `src/app/(dashboard)/...`, without a `[locale]/` wrapper — `next-intl` isn't wired up yet, so there is no locale-routing segment. `src/app/login/` (Phase 2C) is similarly flat, outside any route group, not under `(auth)/`.

```
app/
├── login/                              # IMPLEMENTED (Phase 2C): page.tsx — minimal Supabase Auth
│                                        # email/password sign-in/sign-up, no [locale]/(auth)/ wrapper
├── (dashboard)/
│   ├── page.tsx                        # IMPLEMENTED (Phase 2A): Dashboard, static demo data
│   ├── jobs/page.tsx                   # IMPLEMENTED (Phase 2A): flat placeholder page
│   │   [jobId]/page.tsx, new/page.tsx  # FUTURE (Phase 5)
│   ├── apply/[jobId]/…                 # FUTURE (Phase 5) — Apply wizard, not scaffolded
│   ├── applications/page.tsx           # IMPLEMENTED (Phase 2A): flat placeholder page
│   │   [applicationId]/page.tsx        # FUTURE (Phase 5)
│   ├── documents/page.tsx              # IMPLEMENTED (Phase 2A): flat placeholder page — FUTURE (Phase 3) for real upload UI
│   ├── help/page.tsx, settings/page.tsx, more/page.tsx  # IMPLEMENTED (Phase 2A): flat placeholder pages
│   └── profile/                        # IMPLEMENTED (Phase 2C) — real CRUD, not a placeholder
│       ├── layout.tsx                  # ProfileLayout: renders ProfileNav + children
│       ├── page.tsx                    # Personal Information (default landing)
│       ├── actions.ts                  # Server Actions for Personal Information
│       ├── work-experience/{page.tsx,actions.ts}
│       ├── skills/{page.tsx,actions.ts}
│       ├── education/{page.tsx,actions.ts}
│       ├── certifications/{page.tsx,actions.ts}
│       ├── languages/{page.tsx,actions.ts}
│       ├── professional-profiles/
│       │   ├── page.tsx, actions.ts    # list + create
│       │   └── [id]/page.tsx           # per-profile master-data selection editor
│       └── cvs/page.tsx                # IMPLEMENTED (Phase 2A) as a placeholder only — real CV
│                                        # generation is FUTURE (Phase 4, ADR-002)
[locale]/ wrapper, (auth)/ route group   # APPROVED TARGET-STATE — next-intl not wired up yet;
                                          # would relocate login/ under (auth)/ when i18n lands
api/webhooks/                            # FUTURE — no webhook integration exists yet
proxy.ts                                 # IMPLEMENTED (Phase 1B, extended Phase 2C): Next.js 16
                                          # Proxy — session refresh + auth-gate redirect to /login
components/
├── ui/                                  # IMPLEMENTED: button, input, card, icon, badge-status,
│                                         # badge-match-score, skeleton, empty-state, error-state
│                                         # (Phase 2A), modal (Phase 2C). No toast.tsx yet.
├── sections/                            # IMPLEMENTED: app-shell, app-sidebar, app-topbar,
│                                         # bottom-tab-bar, professional-profile-selector,
│                                         # section-header (Phase 2A), profile-nav (Phase 2C)
└── features/
    ├── dashboard/                       # IMPLEMENTED (Phase 2A): greeting-header, metrics-row,
    │                                     # profile-strength-card, professional-profiles-card,
    │                                     # best-matches-card, recent-applications-card,
    │                                     # ai-insight-card — static demo data, no persistence
    ├── shell/                           # IMPLEMENTED (Phase 2A): placeholder-page.tsx — shared
    │                                     # empty-state shell for not-yet-built nav destinations
    └── profile/                         # IMPLEMENTED (Phase 2C): personal-info-form,
                                          # work-experience-section, skills-section,
                                          # education-section, certifications-section,
                                          # languages-section, professional-profiles-section,
                                          # professional-profile-editor
lib/
├── design-tokens/                       # IMPLEMENTED (Phase 2A): theme.ts
├── navigation/                          # IMPLEMENTED: nav-config.ts (Phase 2A) — now also
│                                         # exports PROFILE_NAV (Phase 2C)
├── demo-data/                           # IMPLEMENTED (Phase 2A): dashboard.ts — static only,
│                                         # not a pattern to extend once real data exists
├── utils/                               # IMPLEMENTED (Phase 2A): cn.ts
├── supabase/                            # IMPLEMENTED (Phase 1B, extended Phase 2C)
│   ├── schema.ts                        # exports APP_SCHEMA ("jobpilot")
│   ├── client.ts                        # browser client (publishable/anon key), schema-scoped
│   ├── server.ts                        # server client (user-scoped, cookie-bound), schema-scoped
│   ├── proxy.ts                         # updateSession() — now includes the Phase 2C auth-gate
│   │                                     # redirect (unauthenticated -> /login and back)
│   └── (no admin.ts yet)                # no service-role client — see SECURITY.md §5
├── domain/                              # IMPLEMENTED (Phase 2C), business logic, framework-agnostic
│   ├── career-profile/                  # certifications, education, languages, personal-info,
│   │                                     # skills, work-experience — one module per master entity
│   ├── professional-profile/index.ts    # CRUD + junction-table selection logic
│   ├── shared/                          # action-result.ts, auth-context.ts (requireUserId,
│   │                                     # ensureProfileRow), errors.ts (DomainError)
│   ├── jobs/                             # FUTURE (Phase 5)
│   ├── matching/                         # FUTURE (Phase 5, ADR-003)
│   └── applications/                     # FUTURE (Phase 5)
├── validations/                         # IMPLEMENTED (Phase 2C): career-profile.ts — Zod schemas
│                                         # for every master entity + professional profile
├── ai/                                  # FUTURE (Phase 3+) — no file in this tree exists yet
│   ├── provider.ts, providers/anthropic.ts, parsing/, matching/, generation/, embeddings/
├── jobs/dispatch.ts                     # APPROVED TARGET-STATE (ADR-004) — not built yet
├── cv/                                  # APPROVED TARGET-STATE (ADR-002), Phase 4 — not built yet
│   ├── templates/, render.ts
└── audit/                               # FUTURE — audit-log write helpers (INSERT-only)
supabase/
├── migrations/                          # IMPLEMENTED: 2 migrations applied — Phase 1B
│                                         # (jobpilot.profiles) and Phase 2C (11 tables, see
│                                         # DATABASE.md and ROADMAP.md)
├── tests/                               # IMPLEMENTED (Phase 2C): phase2c_rls_isolation.test.sql
│                                         # — repeatable RLS verification script, not yet wired
│                                         # into CI (no local Supabase CLI/Docker stack yet)
├── functions/                           # APPROVED TARGET-STATE (ADR-004) — not created yet
└── config.toml                          # FUTURE — no Supabase CLI project config yet
docs/                                    # this document set
```

---

## 3. Layering Rules

1. **UI components never talk to Supabase or AI providers directly.** They call Server Actions or hooks that call into `lib/domain/*`.
2. **`lib/domain/*` contains business logic and is framework-agnostic** — no `next/navigation`, no React imports. Pure functions + typed interfaces, unit-testable in isolation.
3. **`lib/supabase/*` is the only place Supabase clients are constructed.** Two variants are implemented (Phase 1B):
   - `client.ts` — browser, publishable/anon key, RLS-bound to the logged-in user.
   - `server.ts` — server components/actions, user-scoped session (cookie-bound), RLS-bound.
   - A third variant, `admin.ts` (service-role key, server-only), is **not created yet** and must not be added speculatively — only for the narrow allowlisted operations in `SECURITY.md` §5, once a real use case exists, with sign-off per `SECURITY.md` §5's "no unilateral service-role endpoint" rule.
4. **`lib/ai/*` is the only place any AI provider SDK is imported.** Everything else in the app talks to `ProviderAdapter`, never to `@anthropic-ai/sdk` or equivalent directly. See `AI_ARCHITECTURE.md` §1.
5. **`lib/validations/*` (Zod) is the single source of truth for input shape.** Server Actions validate at the boundary; the same schema types the form state on the client. No duplicate hand-written validation.
6. **Server Actions are single-responsibility.** One action = one write operation with its own validation + authorization check, not a grab-bag handler.

---

## 4. Request Lifecycle (typical write path)

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant SA as Server Action
    participant V as Zod Validation
    participant D as lib/domain
    participant SB as Supabase (RLS)
    participant Audit as Audit Log

    U->>SA: submit form (e.g. update work experience)
    SA->>V: parse + validate input
    V-->>SA: typed, safe payload (or reject)
    SA->>D: call domain function
    D->>SB: query/mutate as user-scoped client
    SB-->>D: RLS-filtered result
    D->>Audit: write audit entry (critical ops only)
    D-->>SA: result / typed error
    SA-->>U: revalidate + UI update
```

AI-touching writes insert an extra step: domain logic writes AI output to a **review queue** table, never directly to master data. The user-facing "approve" action is a separate, explicit Server Action. See `AI_ARCHITECTURE.md` §2.

---

## 5. Background / Async Work (ADR-004)

Some operations (document parsing, job description parsing, embedding generation, on-demand match recomputation) are not safe to run synchronously inside a request:

- **Short AI calls** (single-field extraction, short generation) run inline in a Server Action with a loading state in the UI.
- **Longer pipelines** (document validation + parsing, CV/job parsing, on-demand match recompute) run as **Supabase Edge Functions** — the MVP background-processing mechanism. **No external queue infrastructure is introduced in MVP.**
- All background-triggering code goes through one internal **job-dispatch interface** (`lib/jobs/dispatch.ts`), not direct Edge Function invocations scattered through domain code. The MVP implementation of that interface invokes an Edge Function; callers don't know or depend on that detail. This is the seam that lets a durable queue/job runner be introduced later — if document-processing or AI workload volume grows enough to hit Edge Function execution-time/concurrency limits — as an implementation swap behind the same interface, not a cross-cutting rewrite.
- Jobs are triggered by an explicit user action or a required product-flow step (e.g. entering the Apply wizard needs a fresh match) — writing progress/results back to a status column the UI polls or subscribes to via Supabase Realtime (`documents.status` per `SECURITY.md` §3, `job_matches.is_stale`/`computed_at` per `DATABASE.md` §7).
- No background job writes directly to master data — the review-gate rule applies regardless of sync/async execution.
- Background jobs never auto-trigger AI-expensive work as a side effect of routine data edits — see match recomputation's staleness-invalidation model (`AI_ARCHITECTURE.md` §3, ADR-003) for the pattern this follows generally: mark-as-needing-work is cheap and can happen inline; the expensive work itself only runs on explicit trigger.

---

## 6. State Management

- Server state (career data, jobs, applications) is fetched via Server Components / Server Actions — no client-side global store duplicating server data.
- Ephemeral UI state (wizard step, form drafts, optimistic UI) uses local component state or a small client store scoped to a feature (e.g. the Apply wizard), never a global app-wide store.
- Supabase Realtime is used only where live updates matter (e.g. AI generation progress, application status changes across tabs) — not as a default data-fetching pattern.

---

## 7. Error Handling Conventions

- Domain functions return typed `Result<T, DomainError>` values (or throw a small set of typed error classes) — never raw Supabase/Postgres errors leak to the UI layer.
- Server Actions map domain errors to user-safe messages; internal details are logged server-side only.
- AI provider failures are caught in `lib/ai` and normalized to a common error shape (`AIProviderError`) so UI error states don't need to know which provider is configured.

---

## 8. Environment Separation

- **Local**: Supabase local dev stack (`supabase start`) — never point local development at production data.
- **Preview** (Vercel PR deployments): dedicated Supabase branch/project per `SECURITY.md` environment rules — never production data. Not yet exercised (no PR deployments have run).
- **Production**: locked down per `SECURITY.md`, service-role key never present in any client-reachable environment variable.

### Vercel production deployment (Phase 2B, complete)

| Field | Value |
|---|---|
| Vercel project | `jobpilot-ai` |
| Vercel team | `vidal-renaos-projects` |
| Production URL | https://jobpilot-ai-lake.vercel.app |
| GitHub integration | Connected (`vidal-renao/jobpilot-ai`, `main`) |
| Production env vars | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_DB_SCHEMA` only — no service-role key, no AI provider keys |

Deployed via the Vercel CLI (`vercel link`, `vercel env add`, `vercel --prod`) rather than the MCP `create_git_project` tool, which returned a 403 permission error on the git-linking step (likely the Vercel GitHub App needing authorization for this specific repo — the CLI path connected it successfully instead, so this isn't an open gap). `NEXT_PUBLIC_APP_URL` was deliberately not configured — it isn't referenced anywhere in `src/` yet, and adding unused env vars ahead of need isn't done per the master standard's no-speculative-config rule.

### Approved Supabase project — connected (Phase 1B, complete)

| Field | Value |
|---|---|
| Project | vidal-renao's Project |
| Project ref | `upuhppsbolpdpaighzfq` |
| Region | `eu-central-2` |
| Dedicated schema | `jobpilot` (first table live: `jobpilot.profiles`) |

**This is a shared Supabase project** — it also hosts unrelated apps' schemas/tables in `public` (e.g. `nat_*`, `cae_*`, `agencies`, `candidates`) and their own dedicated schemas (e.g. `opspilot`). JobPilot AI work must never touch those — every JobPilot migration is scoped to the `jobpilot` schema only.

All application tables in `DATABASE.md` are schema-qualified under `jobpilot`, not `public` — migrations (`supabase/migrations/`) target `jobpilot` explicitly (fully-qualified `CREATE TABLE jobpilot.*`), and both Supabase clients (`lib/supabase/client.ts`, `server.ts`) set `db.schema` from `lib/supabase/schema.ts`'s `APP_SCHEMA` constant (`NEXT_PUBLIC_SUPABASE_DB_SCHEMA`, defaulting to `"jobpilot"`) so queries never silently fall back to `public`.

**Grants** (opt-in, least-privilege — matches Supabase's current "explicit exposure" guidance, see `docs/DATABASE.md`/`docs/SECURITY.md`): `authenticated` has `USAGE` on the schema and `SELECT/INSERT/UPDATE` on `jobpilot.profiles` only; `anon` has no grants on `jobpilot` at all (no anonymous use case exists); `service_role` retains its grants for future server-only operations. Each new table's migration must grant explicitly — there is no blanket `ALTER DEFAULT PRIVILEGES` making new `jobpilot` tables reachable automatically.

**Known remaining gap — Data API "Exposed schemas" dashboard setting**: reaching `jobpilot` tables through the Supabase Data API (PostgREST, i.e. what `@supabase/supabase-js`/`@supabase/ssr` use) additionally requires `jobpilot` to be listed in **Project Settings → API → Exposed schemas** in the Supabase Dashboard. This is a project-level PostgREST config value, not a database object, and this project is shared with other apps whose own exposed-schema configuration cannot be safely read or replaced via SQL/MCP tooling without risking silently un-exposing another app's schema — see `SECURITY.md` §1 for why this was deliberately not done via the `ALTER ROLE authenticator SET pgrst.db_schemas` SQL escape hatch. **Action required before any app code can query `jobpilot` tables over the Data API**: add `jobpilot` to the Exposed Schemas list in the Dashboard (additive — do not remove any schema already listed there).

---

## 9. Accessibility & Responsiveness

Implementation must follow `DESIGN_NORMALIZATION_PLAN.md` §14 (single `lg:` structural breakpoint, functional parity mobile/desktop) and §15 (accessibility baseline: labeled inputs, `aria-live` regions for AI generation status, focus management in modals/wizards, WCAG AA contrast). This is enforced in code review, not left to the design layer alone.

---

## 10. What's Deliberately Not Decided Yet

Resolved by `docs/ADR.md` (no longer open):
- ~~Background job runner choice~~ → **ADR-004**: Supabase Edge Functions for MVP, behind a job-dispatch interface.
- ~~Exact CV rendering approach~~ → **ADR-002**: template-based, structured data (`snapshot`) separate from templates (`cv_templates`); the specific PDF export mechanism (HTML→PDF service vs. React-PDF, etc.) remains an implementation choice made in Phase 4, but the *architecture* (structured data + template → PDF) is fixed.

Still open:
- Specific PDF export tooling/library for the render step in `lib/cv/render.ts` — Phase 4 implementation detail, not an architectural decision.
- Payments/billing architecture — out of scope per `SDD.md` §5.
- Exact retention periods for soft-deleted/purge-eligible data — **ADR-005** fixes the architecture (soft-delete + future purge job); the numbers themselves need product/legal approval before general availability (`SECURITY.md` §8).
