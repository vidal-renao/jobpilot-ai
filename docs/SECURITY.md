> Current implementation: read [Project status](PROJECT_STATUS.md) first. Security requirements here remain binding; dated Phase 1/2 verification, environment-variable inventories and gap notes are historical unless reaffirmed by later evidence. In particular, some historical tables enable but do not force RLS; newer user-data tables must do both. Local SQL tests do not certify authenticated browser E2E.

# JobPilot AI — Security

> Shared Auth clarification (2026-09-28): application schemas do not create
> separate identity providers. Password changes affect the shared Auth identity.
> JobPilot offers existing-account email-link login without credential changes;
> see [Shared authentication](SHARED_AUTH.md) for callback and delivery boundaries.

> Current evidence (2026-09-26): see [Database reconciliation](DATABASE_RECONCILIATION.md).
> Earlier phase-status statements below are historical, not a certification of
> current production behavior. Matching, documents, AI integrity and dependencies
> still have open blockers. The offline replay does not certify authenticated E2E.

> Binding rules for tenant isolation, data access, and secret handling. Every PR touching data access or auth must be checked against this document. Aligns with the VIDAL ECOSYSTEM Swiss DSG/nDSG compliance baseline.
> MVP decisions affecting this document are recorded in `docs/ADR.md` (ADR-005 retention, ADR-006 upload trust model) — this document reflects those decisions.

---

## 1. Tenant Isolation

JobPilot AI is single-database, multi-tenant, tenant = `auth.users.id` (via `profiles.id`).

- **No tenant ever queries or is served another tenant's data**, under any code path — including AI pipelines, background jobs, and admin tooling.
- Isolation is enforced at the **database layer** (RLS), not application-layer filtering. Application-layer `WHERE user_id = ...` clauses are defense-in-depth, never the primary control — they must never be the *only* thing preventing cross-tenant access.
- Every table in `DATABASE.md` that stores user data carries a direct or indirect `user_id` and has RLS **enabled and forced** (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`, so even the table owner role is subject to policy unless using the service-role bypass explicitly). Verified on `jobpilot.profiles` in Phase 1B — see §2's test record below.
- Junction/reference tables (`pp_work_experiences`, etc.) are isolated by joining through their parent's `user_id` in the policy `USING`/`WITH CHECK` clause — a row is never accessible just because its own columns look right; the ownership chain is always checked.

### The Supabase project is shared — an additional isolation boundary

The approved Supabase project (`ARCHITECTURE.md` §8, ref `<supabase-project-ref>`) hosts multiple unrelated apps, each in its own schema or in `public`. This adds a boundary above per-user tenant isolation: **JobPilot AI must never read, write, or reconfigure anything outside the `jobpilot` schema.** Concretely:

- No JobPilot migration creates objects, triggers, or policies outside `jobpilot.*`.
- No JobPilot code path adds a trigger to the shared `auth.users` table — confirmed necessary in Phase 1B when RLS testing found `auth.users` already has another app's `handle_new_user()` trigger (see `DATABASE.md` §3).
- Project-wide PostgREST configuration (the `authenticator` role's `pgrst.db_schemas` setting, i.e. the Dashboard's "Exposed schemas" list) is **not** modified via SQL, because it is a single project-global value shared by every app on the project and cannot be safely read-then-unioned via the tooling available — see `ARCHITECTURE.md` §8 for the resulting manual action required (adding `jobpilot` to Exposed Schemas via the Dashboard) before `jobpilot` tables are reachable over the Data API.

---

## 2. Row Level Security Strategy

### Default posture
**Deny by default.** A table with RLS enabled and no policies denies all access. Every table gets explicit policies; nothing relies on "no one has found the hole yet."

### Policy pattern (applies to nearly every table)
```
-- illustrative, not a migration
CREATE POLICY "select_own" ON master_work_experiences
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert_own" ON master_work_experiences
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update_own" ON master_work_experiences
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete_own" ON master_work_experiences
  FOR DELETE USING (user_id = auth.uid());
```

### Table-class-specific rules

| Table class | Policy notes |
|---|---|
| Master Career Profile tables | Full CRUD for owner only. No cross-user SELECT ever (no "public profile" feature exists — if added later, it is a new, explicitly-scoped, opt-in policy, not a relaxation of these). |
| `professional_profiles` + junctions | Full CRUD for owner; junction tables' policies join to `professional_profiles.user_id`, not a duplicated `user_id` column, to avoid drift between the two. |
| `cvs`, `cover_letters` | Owner SELECT/INSERT; **no UPDATE** (generated artifacts are immutable, new version = new row, per `DATABASE.md` §6); owner DELETE (soft, see §8). |
| `jobs`, `job_matches` | Full CRUD for owner. `job_matches` INSERT/UPDATE restricted to server-side (service context) since scores are system-computed, not user-editable — see §5. |
| `applications` | Full CRUD for owner. |
| `application_events` | Owner **SELECT only** — INSERT happens exclusively through a server-side function/trigger, never direct client insert, to keep the audit trail trustworthy (a user must not be able to fabricate their own status history). |
| `documents` | Owner CRUD on metadata row; underlying file access governed separately by Storage policies (§3). |
| `ai_suggestions` | Owner SELECT/UPDATE (to approve/reject); INSERT is server-side only (a user cannot fabricate an "AI suggestion" to bypass the review-gate semantics elsewhere in the app). |
| `audit_log` | **No client access at all** — not even owner SELECT by default (consider a narrow, explicitly-designed self-service export instead, per §8) — service-role/server-only. |
| `embeddings` | No direct client access — read/write exclusively through server-side matching/search functions, since `owner_type`/`owner_id` is polymorphic and not natively RLS-checkable by Postgres FK; the server layer enforces ownership before ever touching this table. |

### Testing requirement
Every RLS policy ships with an automated test asserting both the allow case and the deny case (see `TESTING.md` §3). A policy without a negative test (proving user B cannot see user A's row) is not considered complete.

**`jobpilot.profiles` verification (Phase 1B)**: run manually via `execute_sql` inside a single `BEGIN…ROLLBACK` transaction (self-cleaning — no synthetic data persists in the shared project; the FK to `auth.users` was temporarily dropped for the transaction only, to avoid inserting into the shared `auth.users` table, then restored by the rollback). All 8 assertions passed: anonymous SELECT denied at the schema-grant layer (no `USAGE` grant to `anon`); authenticated user sees exactly their own row; cross-tenant SELECT by id returns zero rows; own-row UPDATE succeeds; cross-tenant UPDATE affects zero rows (verified unchanged via a service-role read); an ownership-spoofing UPDATE (rewriting `id` to another user's id) is blocked by the `WITH CHECK` clause; RLS confirmed `ENABLE`d and `FORCE`d via `pg_class`.

**Phase 2C tables verification (all 12: 6 master tables, `professional_profiles`, 5 `pp_*` junctions)**: the same method, extended and now saved as a repeatable script — `supabase/tests/phase2c_rls_isolation.test.sql`. Two synthetic tenant ids are impersonated via `request.jwt.claims` (the same mechanism `auth.uid()` reads from) inside one `BEGIN…ROLLBACK` transaction; every assertion either passes silently or `RAISE EXCEPTION`s, aborting the whole transaction immediately on the first defect. **69/69 assertions passed** on 2026-08-27, with zero cross-tenant leaks found:
- RLS confirmed `ENABLE`d and `FORCE`d on all 12 tables (one combined check).
- Every master table + `professional_profiles`: owner INSERT/SELECT/UPDATE succeeds; cross-tenant SELECT returns zero rows; cross-tenant UPDATE affects zero rows; an ownership-spoofing INSERT (claiming another user's `user_id`) is blocked by `WITH CHECK`.
- Every junction table (`pp_work_experiences`, `pp_education`, `pp_certifications`, `pp_languages`, `pp_skills`): the owner can associate her own master row into her own profile; she **cannot** associate another user's master row into her own profile, and **cannot** associate her own master row into another user's profile — both blocked by the `WITH CHECK`'s dual `EXISTS` (profile ownership *and* master-row ownership); the other user can neither SELECT, UPDATE, nor DELETE the resulting junction row, even though the row carries no direct `user_id` column (the ownership-chain join is exercised, not assumed correct — `TESTING.md` §4).
- Anonymous access denied outright (no `anon` grant exists anywhere in the Phase 2C migration) — checked on a representative master table, `professional_profiles`, and one junction table.

No data was left behind: all 12 tables confirmed back at 0 rows and the temporarily-dropped `auth.users` foreign keys confirmed restored after the rollback.

**Known gap, tracked as a follow-up (not a Phase 2C blocker)**: this verification is not wired into `npm run test` / CI. `TESTING.md` §9 requires automated integration/RLS runs to target a local or ephemeral Supabase instance, never a shared project, and no Supabase CLI/Docker-based local stack is provisioned for this repo yet. Until that infrastructure exists, `supabase/tests/phase2c_rls_isolation.test.sql` must be re-run by hand after any change to a Phase 2C RLS policy — it is not a substitute for the automated, CI-gated suite `TESTING.md` §2–§4 ultimately calls for, but it is real, executed verification against the actual policies in the actual project, not a manual read-through.

---

## 3. Storage Policies (Supabase Storage)

Buckets, all **private** by default:

| Bucket | Contents | Access pattern |
|---|---|---|
| `documents` | Uploaded resumes, certificates | Owner-only via signed URL, short expiry (e.g. 5 min), generated server-side after an authorization check |
| `cvs` | Generated CV files | Same — owner-only, signed URL |
| `cover-letters` | Generated cover letter files | Same |
| `avatars` | Profile pictures | Can be public-read (low sensitivity) **if** the product wants public avatar URLs; default to private-with-signed-URL unless there's a specific need for public embedding — treat "public" as an explicit, reviewed exception, not a default. |

Rules:
- Storage RLS policies mirror the same `user_id = auth.uid()` ownership check, keyed off a path convention: `{bucket}/{user_id}/{file_id}` — the policy checks the path prefix against the caller's `auth.uid()`, so ownership is derivable from the object path itself, not a separate lookup.
- No file is ever served via a permanent public URL for sensitive buckets (`documents`, `cvs`, `cover-letters`).
- Uploads are size- and MIME-type-restricted at both the client (UX) and the Storage policy / server validation (enforcement) layer — client-side restriction is never trusted alone.
- Virus/malware scanning of uploaded documents is a recommended addition before general availability (not yet implemented — flagged as a risk in the report, not solved by this document). The upload trust model (below) reserves the exact point where scanning plugs in, so adding it later doesn't require restructuring the flow.

### Upload Trust Model (ADR-006)

Every uploaded document passes through an explicit state machine before it is treated as trusted input to *anything*, including AI parsing (`AI_ARCHITECTURE.md` §4.1):

```
uploaded → validating → validated → processing → parsed
                     └→ rejected / quarantined  (terminal, at any validation/processing failure)
```

The architecture supports, as first-class concerns:

| Concern | Rule |
|---|---|
| **Allowed file types** | Explicit allowlist (e.g. PDF, DOCX, common image formats for certificates), never a denylist. |
| **MIME validation** | Server-side content inspection of the actual bytes — the client-declared MIME type is never trusted alone. |
| **Extension validation** | Filename extension checked against the same allowlist and cross-checked against the detected MIME type; a mismatch is a rejection reason, not a warning. |
| **Maximum file size** | Enforced server-side before the file is accepted as `validated` — client-side size checks are UX only. |
| **Secure generated storage paths** | The stored object path is always server-generated (`{bucket}/{user_id}/{generated_file_id}`), never derived from the user-supplied filename — prevents path traversal/collision and keeps the ownership-by-path Storage policy correct regardless of what the user named the file. |
| **Private buckets** | Uploads are never placed in a publicly readable bucket (already covered above — restated here because it's part of the trust model, not just a bucket-config detail). |
| **Processing status** | `documents.status` (`DATABASE.md` §6) reflects the full state machine above, not just a narrow parsing sub-state. |
| **Future malware scanning integration** | The state machine reserves an explicit slot between `validated` and `processing` for a scan step; MVP does not implement scanning, but the flow does not need to change shape when it's added. |
| **Rejection/quarantine states** | A file failing any check lands in a terminal `rejected` (automatic checks — bad MIME/size/type) or `quarantined` (reserved for future scan-flagged content pending review) state. A file is never silently dropped, and never silently treated as valid. |

**Hard rule**: AI parsing is only ever invoked on a document once it reaches `validated`/`processing`. A raw `uploaded` document is never handed to any AI pipeline — this ordering is enforced in code, not just documented as a convention.

---

## 4. Server / Client Trust Boundaries

- **The browser is always untrusted.** Every authorization decision is re-checked server-side, even if the UI already hides an action the user "shouldn't" be able to do.
- **Client-side Supabase client** (`lib/supabase/client.ts`) uses the anon key only, and is always subject to RLS — it is safe by construction to expose, but it is never assumed to enforce business rules beyond what RLS itself encodes.
- **Server Actions / Route Handlers** are the only place that can use a user-scoped server client with elevated context (e.g. reading the session to determine `auth.uid()`), and the only place service-role access is even reachable (§5).
- **Session verification (2026-10-11):** the proxy and server code verify the session JWT with `auth.getClaims()` — ES256 signature and expiry checked locally against the project's JWKS (cached in memory), memoized once per request (`getSessionUser`). PostgREST verifies the same JWT on every query, so RLS is unaffected. Trade-off: a session revoked elsewhere stays valid until its access token expires (≤ 1 h). Sensitive flows (Microsoft mailbox connect/callback/sync, account settings) still call `auth.getUser()` against the Auth server.
- **No Server Action trusts an ID passed from the client as proof of ownership.** Ownership is always re-derived from the authenticated session and enforced by RLS on the resulting query — a client-supplied `user_id` field is never used to scope a query.
- AI provider calls happen server-side only (`lib/ai/*`) — provider API keys are never sent to or usable from the browser.

---

## 5. Service-Role Usage Rules

The Supabase service-role key bypasses RLS entirely. Treat it as a loaded gun.

- Lives **only** in a server-only environment variable (`SUPABASE_SERVICE_ROLE_KEY`), never prefixed `NEXT_PUBLIC_*`, never imported into any file that could end up in a client bundle.
- `lib/supabase/admin.ts` is the **only** module allowed to construct a service-role client. Code review rejects any other file instantiating one.
- Allowlisted use cases only:
  1. Writing to `application_events` and `audit_log` (append-only, system-authored rows — §2).
  2. Background/Edge Function jobs (MVP background-processing mechanism per **ADR-004** — no external queue yet) that must operate across the boundary of a single user's session (e.g. an on-demand match recomputation triggered by the user, or a document-processing pipeline step), where the job itself re-derives and enforces the correct `user_id` scope in its own logic before writing. Match recomputation is explicitly **not** triggered automatically on every data change (ADR-003) — it runs on-demand, which bounds how often this code path executes.
  3. Account deletion cascade (§8), which by definition must act outside a single RLS-scoped session.
  4. Secret-authenticated public-catalogue ingestion: `/api/cron/jobs` (`CRON_SECRET`) and `/api/inbound/email` (`INBOUND_EMAIL_SECRET`, approved by the owner on 2026-10-08). The catalogue cron writes public vacancy listings; email ingestion writes vacancy listings **owned by and private to** one user (`jobs.owner_user_id`, RLS since audit 2026-10-11) through the `service_role`-only RPC `ingest_email_jobs(…, p_owner)`. See `docs/EMAIL_INGESTION.md`.
  5. Microsoft mailbox connections (approved by the owner on 2026-10-11): `/api/integrations/microsoft/callback` stores the session user's AES-256-GCM-encrypted refresh token (AAD = user + mailbox, key in `TOKEN_ENCRYPTION_KEY`, outside the database); the daily cron reads connections to pull job alerts only. Clients can read status columns only (column grant) and delete their own connection; the token column is never selectable. Scope is delegated, read-only `Mail.Read`.
- Portfolio sync (2026-10-11) deliberately uses **no** service role: it runs as the session user through the `SECURITY INVOKER` RPC `apply_portfolio_sync`, so RLS scopes every write. Its outbound fetch of the user-configured URL is https-only, public DNS names only (no IP literals, ports, credentials or localhost), `redirect: "error"`, 10 s timeout, 1 MB cap and schema-validated. See `docs/PORTFOLIO_SYNC.md`.
- Every service-role code path is small, reviewed, and covered by a test asserting it doesn't leak cross-tenant data (§ testing rule in §2).
- Service-role usage does **not** get a blanket exemption from input validation (§6) — bypassing RLS is not a reason to also bypass shape/content validation.
- Per the master engineering standard: **no unilateral new service-role-backed endpoint is ever added without explicit sign-off** — sensitive-env/service-role changes are escalated, not routed around.

---

**Link import (2026-10-14):** `jobpilot.import_user_job` is a `SECURITY DEFINER` RPC callable by `authenticated` (no service role). It derives the owner from `auth.uid()`, validates every field and is rate-limited (60/day). The server-side page fetch guards against SSRF: https only, no IP literals/credentials/custom ports, DNS resolution checked against private, loopback, link-local and CGNAT ranges on every redirect hop (max 3), 8 s timeout, 2 MB cap, HTML only.

**Job deletion (2026-10-14):** `jobpilot.delete_user_job` is a `SECURITY DEFINER` RPC callable by `authenticated` (no service role, no DELETE grant on `jobs`). The owner comes from `auth.uid()`; other users' and shared jobs fail with "Job not found", and jobs with a sent application are refused so the history is kept. Covered by `supabase/tests/delete_user_job.test.sql` (run against the live project with an existing account id, rolled back).

**Job verification (2026-10-18):** `jobpilot.enrich_user_job` follows the same pattern: `SECURITY DEFINER`, `authenticated` only, no UPDATE grant on `jobs`, owner from `auth.uid()`, bounded input. It can only change `key_skills`/`description_summary` of the caller's own private jobs. The domain layer additionally checks ownership and that the pasted text belongs to the saved title before calling it. Covered by `supabase/tests/enrich_user_job.test.sql` (local replay, rolled back) and `src/lib/domain/jobs/enrich.test.ts`.

**Mail status / notifications grants (2026-10-17):** the approved server-only jobs (mail-status scan and daily ntfy counts, authorised 2026-10-14) failed in production with `permission denied` because `service_role` had no privileges on the tables they use. Migration `20261017122930_service_role_mail_status_grants` grants only: `applications` select + update of `status, application_date, follow_up_date, updated_at`; `notes` insert; `application_mail_events` select/insert; `account_settings` select + update of `notified_at`. Client grants and RLS are unchanged. Bulk job deletion (`deleteOwnJobs`) reuses the session-scoped `delete_user_job` RPC per id — no service role.

**Sending applications (2026-10-17, owner sign-off «Envío real con confirmación»):** `Mail.Send` is requested only through `/api/integrations/microsoft/connect?send=1`; the callback sets `mail_connections.can_send` (default false, migration `20261017131829`; clients may read the flag, never the token). `sendApplicationEmail` runs in a Server Action for the session user: service role is used only to read and rotate the encrypted refresh token of a connection with `user_id = auth user`, `status = active`, `can_send = true`, under the same lease as the mailbox sync. Input is validated (email recipient, subject without line breaks, bounded body), attachments are rendered server-side from the user's own package (≤ 3.5 MB), and the package must be a draft for a job not yet applied. The OAuth `returnTo` accepts only `/applications/package/<uuid>` (no open redirect). The recipient address appears only in the user's own note.

**Mail status detection (2026-10-14, authorised by the account owner):** the existing daily mail sync (approved service-role use) also recognises (a) replies from companies the user applied to — acknowledgement, interview invitation, rejection — and (b) applications sent from the connected mailbox. Matching is by company tokens in sender/recipient domain or subject; ambiguous matches are ignored. Only metadata is stored in `jobpilot.application_mail_events` (message id, kind, date, job) plus a fixed note text; mail content is never stored. A one-time 120-day look-back reads headers first and fetches at most 80 bodies of matching messages. Statuses only move forward and never override an offer or a rejection.

**Phone notifications (2026-10-14, service-role use approved by the account owner):** the existing cron reads, for users who enabled notifications, only counts (new jobs, follow-ups due, company replies) and posts one daily message to the user's secret ntfy topic (`account_settings.ntfy_topic`, random, ≥ 20 URL-safe chars). The message contains counts and a link to JobPilot — no company names, no personal data.

## 6. Validation

- **Validate at the boundary, trust internally.** Every Server Action and Route Handler validates its input with a `lib/validations/*` Zod schema before touching domain logic — internal function calls between already-validated, already-typed domain code do not re-validate defensively.
- Validation covers: shape/type, length limits, enum membership (e.g. `applications.status` transitions — see below), and — for anything AI-related — that the payload matches the expected `ai_suggestions` shape before it's ever considered for approval.
- **State-machine validation for status fields**: `applications.status` and `ai_suggestions.status` transitions are validated against an explicit allowed-transition map (e.g. `pending → approved | rejected`, never `approved → pending`) — not just "any enum value is fine."
- File uploads: validated for MIME type, size limit, extension, and (recommended) a magic-byte check server-side — this is the `uploaded → validating → validated` transition of the upload trust model (ADR-006, §3) and is never skipped or short-circuited, including for internal/admin-initiated uploads.
- All validation failures return typed, user-safe error messages — never a raw stack trace or SQL error string.

---

## 7. Document Privacy

- Uploaded resumes/certificates and generated CVs/cover letters are **personal data** under Swiss DSG/nDSG (and likely GDPR for DACH users) — treated as sensitive by default, not just "files."
- No document content is used for anything beyond the user's own account (no cross-user training data reuse, no aggregate analytics on document *content* without explicit, separate, informed consent — a decision not yet made, see Roadmap/open questions).
- AI providers receive document content only as needed for the specific parsing/generation call in progress (§ see `AI_ARCHITECTURE.md` §1 for provider data-handling requirements) — no document is sent to a provider for storage/training purposes; provider selection must confirm zero-retention or opt-out-of-training terms before being enabled in production.
- Documents are never emailed, logged in full, or included in error-tracking payloads. Logging redacts document content and PII fields (see below).
- Access to any user's documents by JobPilot AI staff (support/debugging) requires an explicit, audited, time-boxed break-glass procedure using the service role — never ad-hoc production database access. (Procedure itself is an operational detail to define before launch, flagged in Roadmap.)

---

## 8. Deletion & Account Lifecycle

Governing decision: **ADR-005** (soft deletion with deferred retention periods).

- **User-initiated deletion is self-service** where feasible: deleting a work experience, document, CV, professional profile, etc. is a soft-delete (`deleted_at`) by default, giving a recovery window. A **future purge process** (not built in MVP) will later remove soft-deleted rows and their Storage objects after a defined retention window — see the retention note below for why that window isn't fixed yet.
- **Purge scope** (architecture supports this now; the job itself is a `ROADMAP.md` Phase 7 item): deleted account data, deleted documents, rejected `ai_suggestions`, and superseded/old generated artifacts (`cvs`/`cover_letters` versions) are all purge-eligible once retention periods are approved.
- **Full account deletion**:
  1. User requests deletion (explicit confirmation flow, not a single misclick-able button).
  2. Request is recorded in `audit_log` (`account_deletion_requested`) before anything is removed.
  3. A service-role-executed cascade removes: all master data, professional profiles + junctions, documents + Storage objects, CVs/cover letters + Storage objects, jobs, applications, `ai_suggestions`, `embeddings` rows owned by the user.
  4. `application_events` and `audit_log` rows are **not** deleted outright by default — they are anonymized (user reference nulled/tokenized) rather than removed, to preserve system-level audit integrity without retaining personal data, unless legal/compliance guidance requires full erasure (confirm — this is a compliance decision, not a purely technical one).
  5. Supabase Auth user record is deleted last, after the data cascade succeeds.
- **Data export** ("right to access/portability"): a self-service export of master data + professional profiles + application history as structured JSON is a required feature before general availability under DSG/nDSG — not yet implemented (Roadmap item).
- **Retention periods — explicitly NOT decided yet (ADR-005).** No duration anywhere in this document set is a committed figure; every number that has appeared in drafts (e.g. "30 days," "90 days") is a **placeholder for engineering design purposes only**. Implementation must make retention windows a configuration value, not a hardcoded assumption, so the real figures — once approved by product/legal — can be set without a schema or code change. **General-availability launch is blocked on this approval** (`ROADMAP.md` Phase 7 exit criteria) — until then, soft-deleted data persists without an automatic purge, which is an accepted interim gap, not a final state.

---

## 9. Secrets Management

| Variable | Exposure | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | safe, identifies the project only |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | safe by design, RLS-bound |
| `SUPABASE_SERVICE_ROLE_KEY` | **server-only** | never `NEXT_PUBLIC_*`, restricted per §5 |
| AI provider API keys | **server-only** | never reach `lib/ai` consumers outside the server boundary |
| Any webhook signing secret | **server-only** | used to verify inbound webhook authenticity |

- Secrets are managed via the deployment platform's environment variable store (Vercel), never committed — `.env.example` documents names/shapes only, never real values (see repo root).
- Rotation: service-role key and AI provider keys are rotated on any suspected exposure and on a routine schedule (recommend quarterly, confirm as ops policy).

**Phase 2B production configuration** (`ARCHITECTURE.md` §8): the Vercel production environment for `jobpilot-ai` has exactly `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_DB_SCHEMA` configured — no `SUPABASE_SERVICE_ROLE_KEY`, no AI provider key, no Stitch API key. Verified by scanning the deployed HTML and every served JS chunk for secret-like strings (none found) and by listing Vercel's configured env vars directly (`vercel env ls production`).

---

## 10. Threat Model Summary (high-level)

| Threat | Primary mitigation |
|---|---|
| Cross-tenant data access | RLS enforced + forced on every table (§1–§2) |
| Compromised anon key usage | Anon key is safe-by-design (RLS-bound); no mitigation needed beyond §2 correctness |
| Compromised service-role key | Server-only storage, allowlisted usage, code-reviewed (§5, §9) |
| AI hallucination presented as fact | Review-gate architecture — `ai_suggestions` staging table, never direct writes (`DATABASE.md` §9, `AI_ARCHITECTURE.md` §2) |
| Malicious file upload | Staged upload trust model — type/MIME/extension/size validation before any processing, server-generated storage paths, private storage + signed URLs, reserved slot for future malware scanning (ADR-006, §3, §6) |
| Injection (SQL/prompt) | Parameterized queries via Supabase client (no raw SQL string concatenation); AI prompt inputs are structured/templated, not raw string concatenation of untrusted content — see `AI_ARCHITECTURE.md` |
| Session/token leakage | Supabase Auth session handling via `middleware.ts`, httpOnly cookies, standard Next.js/Supabase SSR patterns |
| Data exfiltration via AI provider | Provider selection requires zero-retention/no-training terms (§7); provider-independent architecture allows switching if terms are unacceptable |

This is a living document — update it whenever a new data type, integration, or AI capability is added.

## Candidate reply content and vacancy correction (2026-10-30)
Mail content copying defaults off and is explicitly switchable by the account owner. Existing mailbox credentials stay encrypted server-side. Text-only reply copies are owner-isolated by existing event RLS and included in account export. No new privileged HTTP endpoint or storage policy is introduced. The transactional service RPC rejects a mailbox not actively owned by the same user; client and anonymous execution is denied. Classification is deterministic, fallible and reviewable from the original email. The vacancy correction RPC derives auth.uid, checks private ownership and refuses sent applications. Disposable SQL tests cover positive and negative access paths; do not run fixtures against the shared project.

review_application_mail_event is an intentional authenticated SECURITY DEFINER RPC with empty search_path. It locks only the auth.uid-owned event, requires a target application belonging to that same user and a visible public/owned job, and writes bounded audit notes. Anonymous and service-role execution is denied. No broader client event-write grants or new privileged HTTP endpoint are introduced.
