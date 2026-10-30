> Current implementation: read [Project status](PROJECT_STATUS.md) and `.github/workflows/quality.yml`. Lint, Vitest, TypeScript, production build and disposable PostgreSQL replay are wired into CI. The Phase 2 test counts/gap notes below are historical; the pyramid describes the target strategy, not proof that every listed suite exists or runs. The replay uses an explicit SQL-test list and does not certify Auth/Storage HTTP or browser E2E.

# JobPilot AI — Testing Strategy

> Current evidence (2026-09-26): see [Database reconciliation](DATABASE_RECONCILIATION.md).
> Earlier phase-status statements below are historical, not a certification of
> current production behavior. Matching, documents, AI integrity and dependencies
> still have open blockers. The offline replay does not certify authenticated E2E.

> Current tests are colocated in `src/**/*.test.{ts,tsx}` and `supabase/tests/`. Use actual command output for counts and results. `npm run test:database` replays the captured historical catalog and forward migrations in a newly created local cluster, then executes its listed SQL suites with synthetic identities. See [Database reconciliation](DATABASE_RECONCILIATION.md) for the runner's boundaries.

---

## 1. Test Pyramid Overview

```
        /\
       /E2E\          few, critical user journeys (Playwright)
      /------\
     /AI      \       contract tests against provider abstraction
    / Contract \
   /------------\
  / Integration  \    domain logic + Supabase (RLS, authorization)
 /----------------\
/   Unit Tests      \  domain logic, validation, pure functions
----------------------
```

Bias toward unit + integration + RLS tests, which are fast and precise. E2E is reserved for the handful of flows where a regression is expensive (auth, apply wizard, data deletion).

---

## 2. Unit Tests

**Tooling**: Vitest.

**Scope**: `lib/domain/*`, `lib/validations/*`, `lib/ai/matching` (deterministic scoring core), pure utility functions. No network, no database, no AI provider calls — everything mocked/stubbed at the boundary.

**Required coverage**:
- Every Zod schema: valid input passes, each invalid-input class fails with the expected error (missing required field, wrong type, out-of-range, disallowed enum value).
- Matching score computation (`AI_ARCHITECTURE.md` §3.2–3.4): given fixed structural inputs, score and `matched_facts`/`gaps` output are deterministic and correctly derived — this is the highest-value unit test in the system since it's the core of "explainable matching."
- Status transition guards (`applications.status`, `ai_suggestions.status` — `SECURITY.md` §6): every allowed transition succeeds, every disallowed transition is rejected.
- Domain error mapping (`ARCHITECTURE.md` §7): domain functions return the correct typed error for each failure class.

**Target**: domain logic and validation schemas at or near 100% branch coverage — this is the cheapest layer to test exhaustively and the one most worth it.

---

## 3. Integration Tests

**Tooling**: Vitest + a real local Supabase instance (`supabase start`), never mocked Postgres — RLS behavior cannot be meaningfully tested against a mock.

**Scope**: Server Actions / domain functions executing against the actual database, exercising real queries, real constraints, real RLS policies.

**Required coverage**:
- Full CRUD round-trip for every entity in `DATABASE.md` (create → read back → update → soft-delete → excluded from default queries).
- Cascade behavior: deleting a `professional_profiles` row correctly cascades/nulls its junction rows without touching master data; master data deletion behavior when referenced by a profile (define and test the actual FK policy chosen at migration time).
- `ai_suggestions` approval flow: approving a suggestion correctly writes to the declared `target_table`/`target_field`; rejecting writes nothing; editing-then-approving persists the edited value, not the original AI output.
- Storage integration: signed URL generation only succeeds for the resource owner; upload validation (MIME/size) rejects disallowed files server-side even if a test bypasses client-side checks.

**Test data policy**: integration tests use synthetic fixture data only — no real user data, no real resumes, ever, per `SECURITY.md` §7.

---

## 4. RLS Tests

A dedicated test class, separate from general integration tests, because a missing/wrong policy is a **security incident**, not a feature bug — these tests get their own required-passing gate in CI.

**Tooling**: Vitest against local Supabase, using two or more distinct authenticated test users (via Supabase Auth admin API in the test setup) to exercise cross-tenant scenarios — or `pgTAP` at the SQL level for policy-only tests where a full app-layer round-trip isn't necessary.

**Required coverage — for every table listed in `SECURITY.md` §2**:
- **Positive case**: the owning user can SELECT/INSERT/UPDATE/DELETE (per the table's allowed operations) their own row.
- **Negative case (mandatory, non-optional)**: a second, unrelated authenticated user **cannot** SELECT, UPDATE, or DELETE the first user's row, and cannot INSERT a row claiming another user's `user_id`.
- **Anonymous case**: an unauthenticated request is denied entirely (no anon-key bypass).
- **Service-role case**: confirm the service-role client *can* bypass RLS (expected), and confirm every server-side call path using it re-derives and enforces the correct `user_id` scope itself (`SECURITY.md` §5) — tested as "does this function leak cross-tenant data when driven by a malicious/incorrect input," not just "does the client library work."
- **Junction-table ownership-chain case**: confirm a junction row (e.g. `pp_work_experiences`) is inaccessible to a non-owner even though the row itself has no direct `user_id` column — the join-based policy is exercised, not assumed correct.

**Definition of done**: per `SECURITY.md` §2, no RLS policy is considered complete without its negative test merged in the same PR.

**First instance (Phase 2C)**: `supabase/tests/phase2c_rls_isolation.test.sql` covers all 12 tables shipped in `jobpilot_phase2c_master_career_profile` using the pgTAP-style SQL-level option mentioned above (two impersonated users via `request.jwt.claims`, inside a `BEGIN…ROLLBACK` transaction) rather than the Vitest+local-Supabase option — the latter requires a local Supabase CLI/Docker stack not yet provisioned for this repo (§9). 69/69 assertions passed, see `SECURITY.md` §2 for the full record. Re-run by hand after any future RLS policy change until this is wired into an automated, CI-gated suite.

---

## 5. Authorization Tests

Distinct from RLS (database-layer) — these test **application-layer** authorization logic that sits above raw row access: e.g. "can this user trigger a CV generation for this Professional Profile," "can this user approve this specific `ai_suggestion`," "is this state transition allowed for this actor."

**Scope**:
- Server Actions reject action attempts on resources the caller doesn't own, even before hitting the database (fail fast, clear error).
- Role/ownership checks in any future multi-actor scenario (e.g. if a "share application status with a mentor" feature is ever added) are tested explicitly — not assumed from RLS alone, since RLS protects rows, not necessarily business-level permissions on top of them.
- Service-role-backed background jobs (§ RLS §4 service-role case) are re-tested here specifically for *authorization logic correctness*, not just data leakage — e.g. a scheduled match-recompute job only recomputes matches for jobs/profiles it was scoped to process.

---

## 6. AI Contract Tests

The AI system is non-deterministic by nature; tests target the **contract** (shape, grounding, gate behavior), not exact wording.

**Tooling**: Vitest, with the provider adapter mocked/stubbed for most tests (fast, deterministic), plus a small, separate, explicitly-flagged suite that hits a real provider (slow, run less frequently — e.g. nightly/pre-release, not on every PR) to catch schema drift from the vendor side.

**Required coverage**:
- **Schema conformance**: every parsing pipeline (`AI_ARCHITECTURE.md` §4.1–4.3) rejects a provider response that doesn't validate against its Zod output schema — malformed output never silently reaches `ai_suggestions`.
- **Review-gate enforcement**: for every pipeline that should write through `ai_suggestions`, assert the write actually lands there and **not** in a master table directly — a regression that accidentally "fast-paths" an AI write around the gate is the single most important AI-layer bug class to catch.
- **Grounding test**: given a fixed set of master-data facts and a generation prompt, assert the mocked-provider-response-handling path correctly rejects/flags an output that references a fact not present in the provided context (this tests the *handling* logic; it cannot test whether a real model actually complies with grounding instructions — that's a prompt-quality/eval concern, tracked separately, not a unit-testable guarantee).
- **Matching determinism**: same input facts + same job requirements → same `matched_facts`/`gaps`/score, run twice (covers the deterministic core; the narration text is allowed to vary and is not asserted verbatim).
- **Explanation traceability**: assert `job_matches.explanation` generation is only ever invoked with `matched_facts`/`gaps` as input (i.e., the function signature/call site enforces this ordering), preventing a future refactor from letting the LLM "free-associate" a fit assessment.
- **Provider error normalization**: simulate a provider failure/timeout, assert it surfaces as the common `AIProviderError` shape, not a leaked vendor-specific error.
- **Traceability fields**: assert every `ai_suggestions` row created by any pipeline has non-null `provider`/`model`/`prompt_version`.

---

## 7. End-to-End (E2E) Tests

**Tooling**: Playwright, against a preview/staging environment with a seeded local Supabase project (never production).

**Critical journeys only** (this list is deliberately short — E2E is expensive to maintain):
1. **Sign up → confirm email → land on Dashboard** (auth works end to end).
2. **Add master career data → create a Professional Profile referencing it → generate a CV** (the core "master data, not duplicated" flow actually works through the UI).
3. **Upload a resume → review AI-extracted suggestions → approve some, reject some → confirm master data reflects only the approved facts** (the review-gate is verified from the user's actual vantage point, not just internally).
4. **Add a job → view explainable match → run the full 4-step Apply wizard → confirm application appears in the tracker** (the flagship end-to-end value proposition).
5. **Request account deletion → confirm data is actually gone (re-login fails, no data recoverable) per `SECURITY.md` §8.**
6. **Mobile viewport parity spot-check**: repeat journey #4 at a mobile viewport, asserting no functional step is unreachable (per the approved "mobile must preserve functional parity" decision) — this is a regression guard for that specific product requirement, not general responsive QA.

---

## 8. CI Gates

| Gate | Blocking? |
|---|---|
| Type check (`tsc --noEmit`, strict mode) | Yes |
| Unit tests | Yes |
| Integration tests | Yes |
| RLS tests (positive + negative) | Yes — treated as a security gate, not a regular test failure |
| AI contract tests (mocked-provider suite) | Yes |
| AI contract tests (live-provider suite) | No (informational, scheduled run — flags provider drift without blocking every PR) |
| E2E critical journeys | Yes, on merge to main / pre-release, not necessarily on every commit (cost tradeoff) |
| Lint / format | Yes |

---

## 9. Test Data & Environment Policy

- No real user data, ever, in any test suite or fixture file.
- Fixtures for career data are synthetic (fake names, fake companies) but realistic enough to exercise parsing/matching logic meaningfully.
- AI contract tests that hit a real provider use a dedicated non-production API key with usage/budget limits and run on a schedule, not per-commit, to control cost.
- Local/CI test runs always target a local or ephemeral Supabase instance — never a shared staging or production project (`ARCHITECTURE.md` §8).

## Candidate journey / replies checks (2026-10-30)
Unit checks cover malformed job headings, canonical deduplication, locations containing email prose, status consistency, multilingual invitation/rejection recognition, quoted messages, ambiguous same-employer roles, RPC idempotency/error propagation and plain-text sanitisation. candidate_mail_responses.test.sql runs in the disposable replay only and covers opt-in, legacy enrichment, chronological state updates, cross-user isolation, denied client RPC access and private vacancy corrections. Windows local Vitest may require a workspace TEMP/TMP directory and --pool=threads; do not treat worker/cache permission failures as passing tests.
Production verification must separately establish CI success, exact deployed commit, applied migration and authenticated browser behaviour. Local SQL replay is not Microsoft OAuth or live mailbox end-to-end evidence. No actual employer mail should be sent merely to test the redesign.
