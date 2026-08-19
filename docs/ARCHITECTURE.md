# JobPilot AI — Architecture

> Engineering source of truth for how the system is built. Pairs with `docs/DATABASE.md` (data), `docs/SECURITY.md` (access rules), `docs/AI_ARCHITECTURE.md` (AI subsystem).
> Status: Phase 1 — Application Foundation. The Next.js app is initialized (Phase 1A, complete — see `ROADMAP.md`); this document's target folder structure (§2) is being built out incrementally as features land, not yet complete end-to-end.
> MVP decisions affecting this document are recorded in `docs/ADR.md` (ADR-002 CV rendering, ADR-004 background processing) — this document reflects those decisions.

---

## 1. Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16.3.1 (App Router, Turbopack) | scaffolded in Phase 1A, matches VIDAL ECOSYSTEM master standard |
| UI library | React 19.2.8 | |
| Language | TypeScript, strict mode | no `any`, no `as unknown` |
| Database | Supabase (PostgreSQL) | RLS on every user-data table |
| Auth | Supabase Auth | email/password + OAuth providers as needed |
| File storage | Supabase Storage | private buckets, signed URLs |
| AI | Provider-independent layer (`lib/ai`), default provider Anthropic Claude | see `AI_ARCHITECTURE.md` |
| Vector search | PostgreSQL `pgvector` extension via Supabase | embeddings for semantic matching |
| Deployment | Vercel | preview deployments per PR |
| i18n | `next-intl` (ES / DE / EN) | UI chrome only, not AI-generated content |
| Styling | Tailwind CSS v4 | tokens sourced from `DESIGN_NORMALIZATION_PLAN.md` |
| Animation | Framer Motion 12 | per master standard |

---

## 2. Target Folder Structure

```
app/
├── [locale]/
│   ├── (auth)/
│   │   ├── login/
│   │   ├── signup/
│   │   └── reset-password/
│   └── (dashboard)/
│       ├── layout.tsx                # AppShell: sidebar (desktop) / bottom-tab (mobile)
│       ├── page.tsx                  # Dashboard
│       ├── jobs/
│       │   ├── page.tsx
│       │   ├── [jobId]/page.tsx
│       │   └── new/page.tsx
│       ├── apply/[jobId]/
│       │   ├── layout.tsx
│       │   ├── profile/page.tsx
│       │   ├── cv/page.tsx
│       │   ├── cover-letter/page.tsx
│       │   └── review/page.tsx
│       ├── applications/
│       │   ├── page.tsx
│       │   └── [applicationId]/page.tsx
│       ├── documents/page.tsx
│       └── profile/
│           ├── page.tsx              # Personal Information (default landing)
│           ├── professional-profiles/
│           ├── work-experience/
│           ├── skills/
│           ├── education/
│           ├── certifications/
│           ├── languages/
│           └── cvs/
│   └── layout.tsx                    # locale metadata, OG
├── api/
│   └── webhooks/                     # external integrations only
middleware.ts                          # next-intl + Supabase session refresh
components/
├── ui/                                # primitives (Button, Input, Card, Badge, Skeleton...)
├── sections/                          # AppSidebar, AppTopbar, BottomTabBar, SectionHeader
└── features/                          # domain components with logic wired to lib/
lib/
├── supabase/
│   ├── client.ts                      # browser client (anon key only)
│   ├── server.ts                      # server client (per-request, user-scoped)
│   └── admin.ts                       # service-role client — server-only, allowlisted callers (SECURITY.md §5)
├── ai/
│   ├── provider.ts                    # ProviderAdapter interface — see AI_ARCHITECTURE.md
│   ├── parsing/
│   ├── matching/                      # deterministic scoring core + staleness marking (ADR-003)
│   ├── generation/
│   └── embeddings/
├── jobs/
│   └── dispatch.ts                    # job-dispatch interface — MVP impl calls Supabase Edge Functions (ADR-004); swappable for a durable queue later without touching callers
├── cv/
│   ├── templates/                     # template definitions — presentation only, no career data (ADR-002)
│   └── render.ts                      # structured snapshot + template_id -> PDF export
├── domain/                            # business logic, framework-agnostic
│   ├── career-profile/
│   ├── professional-profile/
│   ├── jobs/
│   ├── matching/
│   └── applications/
├── validations/                       # Zod schemas — single source of truth for shape + rules
└── audit/                             # audit-log write helpers (INSERT-only)
supabase/
├── functions/                         # Edge Functions — MVP background processing (ADR-004)
├── migrations/                        # SQL migrations, timestamped, forward-only
└── config.toml
docs/                                  # this document set
```

---

## 3. Layering Rules

1. **UI components never talk to Supabase or AI providers directly.** They call Server Actions or hooks that call into `lib/domain/*`.
2. **`lib/domain/*` contains business logic and is framework-agnostic** — no `next/navigation`, no React imports. Pure functions + typed interfaces, unit-testable in isolation.
3. **`lib/supabase/*` is the only place Supabase clients are constructed.** Three variants:
   - `client.ts` — browser, anon key, RLS-bound to the logged-in user.
   - `server.ts` — server components/actions, user-scoped session, RLS-bound.
   - `admin.ts` — service-role key, server-only, used **only** for the narrow allowlisted operations in `SECURITY.md` §5 (never for regular request handling).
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
- **Preview** (Vercel PR deployments): dedicated Supabase branch/project per `SECURITY.md` environment rules — never production data.
- **Production**: locked down per `SECURITY.md`, service-role key never present in any client-reachable environment variable.

### Approved Supabase project (infrastructure fact, not yet connected)

The following project is **approved** as the JobPilot AI Supabase backend. No connection, migration, or table has been created against it yet — that is Phase 1B. Recorded here so Phase 1B doesn't have to re-derive it.

| Field | Value |
|---|---|
| Project | vidal-renao's Project |
| Project ref | `upuhppsbolpdpaighzfq` |
| Region | `eu-central-2` |
| Dedicated schema | `jobpilot` (exists, empty — no tables yet) |

All application tables in `DATABASE.md` are schema-qualified under `jobpilot`, not `public` — migrations (`supabase/migrations/`) must target `jobpilot` explicitly (`search_path` and/or fully-qualified `CREATE TABLE jobpilot.*`) once Phase 1 begins. This is a naming/isolation decision only; it does not change any RLS or layering rule in this document or `SECURITY.md`.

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
