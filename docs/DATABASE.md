> Current implementation: read [Project status](PROJECT_STATUS.md) first, including the observed remote migration-ledger discrepancy. The dated September catalog and original target tables below are historical; later migrations/feature documents add CVs, applications, mailbox and portfolio objects. A local migration file alone does not prove remote application.

# JobPilot AI — Database Design

> Documents the domain model and relationships for the `jobpilot` Postgres schema (Supabase project `<supabase-project-ref>`, region `eu-central-2` — see `ARCHITECTURE.md` §8). Implemented and approved tables are identified below. Migrations are the source of truth for what is live (`supabase/migrations/`, per `ARCHITECTURE.md` §2).
> MVP decisions affecting this model are recorded in `docs/ADR.md` (ADR-001 skills, ADR-002 CV rendering, ADR-003 match staleness, ADR-006 upload trust model) — this document reflects those decisions.
>
> ### Verified catalog at 2026-09-26
>
> 28 tables with RLS enabled; 15 force RLS. See
> [Database reconciliation](DATABASE_RECONCILIATION.md) and the captured catalog
> for actual columns, constraints and grants. Later sections describe target
> models unless explicitly consistent with that catalog.
>
> **Present:** `profiles`, `master_personal_info`, `master_work_experiences`,
> `master_education`, `master_certifications`, `master_skills`, `master_languages`,
> `professional_profiles`, `pp_work_experiences`, `pp_education`, `pp_certifications`,
> `pp_languages`, `pp_skills`, `documents`, `ai_suggestions`, `companies`, `jobs`,
> `job_matches`, `applications`, `job_sources`, `search_runs`, `favorites`, `notes`,
> `user_profiles`, `sectors`, `subsectors`, `role_families`, `source_registry`.
>
> **Absent:** `application_events`, `job_source_endpoints`, `job_source_observations`,
> `cv_templates`, `cvs`, `cover_letters`, `embeddings`, `audit_log`, `skill_taxonomy`.
> Table presence does not prove a complete application workflow. Current matches
> are global; document processing grants and AI integrity remain open blockers.

---

## 1. Design Principles

1. Every table that holds user data has a `user_id` (direct or indirect) tenant column and RLS enabled — see `SECURITY.md` §1–§2 for the enforcement strategy.
2. **Master Career Profile tables are the only place career facts live.** Professional Profiles reference master rows by ID; they do not copy field values.
3. AI-extracted or AI-generated content never writes directly to master tables — it lands in a review-queue table (`ai_suggestions`) and only becomes a master-table row/field after an explicit user-approval write.
4. CVs and cover letters are **generated artifacts**, versioned and immutable once rendered — corrections happen upstream (master data or the professional profile), then a new version is generated.
5. Status/history is append-only where it matters for compliance and trust (`application_events`, `audit_log`) — no destructive updates to historical records.
6. All primary keys are UUIDs (`gen_random_uuid()`), all tables have `created_at`/`updated_at`, soft-delete (`deleted_at`) is used for user-facing content the user might want to recover; hard delete is reserved for account-deletion cascades (`SECURITY.md` §8).
7. Soft-deleted rows, rejected AI suggestions, and superseded generated artifacts are purge-eligible under a **future** purge process — retention windows are not yet finalized (**ADR-005**, `SECURITY.md` §8) and no purge job exists yet; the schema only needs to support soft-delete markers now, not the purge itself.

---

## 2. Entity Overview (ER Diagram)

```mermaid
erDiagram
    PROFILES ||--o{ MASTER_WORK_EXPERIENCES : owns
    PROFILES ||--o{ MASTER_EDUCATION : owns
    PROFILES ||--o{ MASTER_CERTIFICATIONS : owns
    PROFILES ||--o{ MASTER_SKILLS : owns
    PROFILES ||--o{ MASTER_LANGUAGES : owns
    PROFILES ||--|| MASTER_PERSONAL_INFO : has
    PROFILES ||--o{ PROFESSIONAL_PROFILES : owns
    PROFILES ||--o{ DOCUMENTS : uploads
    PROFILES ||--o{ JOBS : tracks
    PROFILES ||--o{ APPLICATIONS : submits
    PROFILES ||--o{ AI_SUGGESTIONS : receives

    PROFESSIONAL_PROFILES ||--o{ PP_WORK_EXPERIENCES : selects
    PROFESSIONAL_PROFILES ||--o{ PP_SKILLS : selects
    PROFESSIONAL_PROFILES ||--o{ PP_EDUCATION : selects
    PROFESSIONAL_PROFILES ||--o{ PP_CERTIFICATIONS : selects
    PROFESSIONAL_PROFILES ||--o{ PP_LANGUAGES : selects
    PROFESSIONAL_PROFILES ||--o{ CVS : generates
    CV_TEMPLATES ||--o{ CVS : renders

    PP_WORK_EXPERIENCES }o--|| MASTER_WORK_EXPERIENCES : references
    PP_SKILLS }o--|| MASTER_SKILLS : references
    PP_EDUCATION }o--|| MASTER_EDUCATION : references
    PP_CERTIFICATIONS }o--|| MASTER_CERTIFICATIONS : references
    PP_LANGUAGES }o--|| MASTER_LANGUAGES : references

    JOBS ||--o{ JOB_MATCHES : scored_against
    PROFESSIONAL_PROFILES ||--o{ JOB_MATCHES : scored_with
    JOBS ||--o{ APPLICATIONS : applied_to
    PROFESSIONAL_PROFILES ||--o{ APPLICATIONS : used_for
    APPLICATIONS ||--o{ APPLICATION_EVENTS : logs
    APPLICATIONS ||--o| CVS : attaches
    APPLICATIONS ||--o| COVER_LETTERS : attaches

    DOCUMENTS ||--o{ AI_SUGGESTIONS : source_of
    AI_SUGGESTIONS }o--|| PROFILES : reviewed_by
```

This diagram shows the target model, not the current catalog. Use the dated inventory above to distinguish existing tables from future entities and relationships.

---

## 3. Identity

### `jobpilot.profiles` — **implemented** (Phase 1B bootstrap migration `jobpilot_phase1b_create_profiles`)
1:1 extension of `auth.users`. Never store auth credentials here — Supabase Auth owns those.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid, PK, `references auth.users(id) on delete cascade` | |
| `email` | text, nullable | denormalized from auth for display/query convenience; nullable because no trigger on the shared `auth.users` table populates it (see note below) — application code sets it on first authenticated request |
| `display_name` | text, nullable | |
| `avatar_url` | text, nullable | Supabase Storage path or external URL |
| `locale` | text, `not null default 'en'`, `check (locale in ('en','de','es'))` | |
| `created_at`, `updated_at` | timestamptz, `not null default now()` | `updated_at` maintained by a `before update` trigger (`jobpilot.set_updated_at()`, `SECURITY INVOKER`, no `SECURITY DEFINER`) |
| `deleted_at` | timestamptz, nullable | soft-delete marker, see `SECURITY.md` §8 |

**Deliberately no trigger on `auth.users`.** This Supabase project is shared with other apps, and `auth.users` already has another app's `handle_new_user()` trigger on it (discovered during RLS testing). Adding a JobPilot-specific trigger to that shared table risks interfering with unrelated apps. `jobpilot.profiles` rows are created by application code (a Server Action) on first authenticated request instead — this is a deliberate deviation from the common Supabase "trigger creates profile row" tutorial pattern, made because this project is multi-app, not single-app.

---

## 4. Master Career Profile (factual source of truth) — **IMPLEMENTED (Phase 2C)**

All 6 tables below are keyed by `user_id` referencing `profiles.id`, one-to-many except `master_personal_info` (one-to-one). Live in migration `jobpilot_phase2c_master_career_profile`, RLS enabled+forced, verified with 69 positive/negative isolation assertions (`SECURITY.md` §2, `supabase/tests/phase2c_rls_isolation.test.sql`). CRUD UI: `src/app/(dashboard)/profile/*`; domain logic: `src/lib/domain/career-profile/*`.

### `master_personal_info`

*2026-10-18 (`work_commitment`):* `seeks_permanent`, `open_to_travel`, `open_to_relocation`, `open_to_on_call`, `flexible_hours` (boolean, default false) and `daily_language_id` (FK `master_languages`, `on delete set null`; trigger `check_daily_language_owner` requires a live language of the same user). Stated by the user, read only by the deterministic cover letter.
Name, headline, location, contact details, links (LinkedIn/portfolio/GitHub), professional summary. One row per user.

### `master_work_experiences`
| Column | Notes |
|---|---|
| `company`, `title`, `location` | |
| `start_date`, `end_date` (nullable = current) | |
| `description` | free text, factual — the "what I actually did" |
| `achievements` | structured list (jsonb or child table `master_work_achievements`) — factual bullet points |
| `source` | `user_entered` \| `ai_extracted_approved` — provenance, never silently AI-authored |
| `source_suggestion_id` | FK to `ai_suggestions`, nullable — traceability back to the extraction that proposed it |

### `master_education`
Institution, degree, field of study, start/end dates, description, same `source`/`source_suggestion_id` provenance columns.

### `master_certifications`
Name, issuing organization, issue date, expiry date (nullable), credential ID/URL, same provenance columns.

### `master_skills`
Per **ADR-001**: MVP skills are user-entered and normalized, not sourced from a pre-built global taxonomy.

| Column | Notes |
|---|---|
| `display_name` | text — exactly as the user typed it, shown in the UI |
| `normalized_name` | text — lowercased/trimmed/punctuation-normalized, used for matching, dedup, and comparison |
| `slug` | text — URL/key-safe form, used for grouping and as a stable reference point |
| `skill_taxonomy_id` | nullable FK, **unpopulated in MVP** — reserved so a future canonical taxonomy can be introduced by backfilling this column, never by restructuring this table (ADR-001) |
| `category` | e.g. technical / soft / language-adjacent tool |
| `proficiency` | enum: beginner / intermediate / advanced / expert, nullable |
| `years_experience` | nullable numeric |
| `source`, `source_suggestion_id` | provenance |

### `master_languages`
Language, proficiency (CEFR-style enum: A1–C2 / native), `source`, `source_suggestion_id`.

**Design note**: every master table carries `source` + `source_suggestion_id` so the UI can always show "how did this get here" — required for the "AI must never invent facts" principle to be auditable, not just policy.

---

## 5. Professional Profiles (tailored views, not duplicated data) — **IMPLEMENTED (Phase 2C)**

`professional_profiles` and its 5 junction tables are live in migration `jobpilot_phase2c_master_career_profile`, RLS enabled+forced (ownership-chain policies verified — a junction row is inaccessible to a non-owner even though it carries no direct `user_id` column). CRUD + per-profile master-data selection UI: `src/app/(dashboard)/profile/professional-profiles/*`; domain logic: `src/lib/domain/professional-profile/index.ts`.

### `professional_profiles`
| Column | Notes |
|---|---|
| `user_id` | FK |
| `name` | e.g. "Backend Engineer — DACH" |
| `target_role`, `target_industry` | nullable, used for matching/generation context |
| `summary` | profile-specific framing text (may be AI-assisted, subject to the same review gate) |
| `is_default` | boolean |
| `created_at`, `updated_at`, `deleted_at` | |

### Selection/junction tables — `pp_work_experiences`, `pp_education`, `pp_certifications`, `pp_languages`
Each is a junction between `professional_profiles` and the corresponding master table:

| Column | Notes |
|---|---|
| `professional_profile_id` | FK |
| `master_*_id` | FK to the referenced master row (**never a copy of its fields**) |
| `include` | boolean — allows "deselecting" a master item for this profile without deleting it |
| `display_order` | integer |
| `emphasis_override` | nullable text — an optional *presentation-layer* rewording (e.g. a tailored bullet phrasing for this profile). This is the only place per-profile "customization" text lives, and it is explicitly a presentation override, not a new fact — the underlying master row remains the fact of record. AI-suggested emphasis text goes through the same `ai_suggestions` review gate before being written here.

### `pp_skills`
Same junction pattern against `master_skills`, plus `display_order` and `include`.

---

## 6. CVs (generated artifacts) — **APPROVED / NOT YET IMPLEMENTED**

CV template/rendered-artifact tables are not implemented. The `documents` table exists, with the actual definition in the recovered migrations and catalog; its processing workflow remains blocked.

Per **ADR-002**: career data and CV content remain structured data throughout. A CV is never *only* a PDF — the PDF is a rendered output of structured content through a template, and templates stay separate from career data.

### `cv_templates`
| Column | Notes |
|---|---|
| `name`, `description` | |
| `is_active` | boolean — inactive templates remain selectable for historical CVs already using them, but aren't offered for new generations |
| `version` | integer — template definitions can evolve; a CV records which template *version* rendered it |
| `created_at`, `updated_at` | |

Template definitions themselves (layout/typography/section-ordering logic) live in code/config, not as row content here — this table is the reference/identity record a `cvs` row points to, plus the metadata needed to know what rendered a given CV.

### `cvs`
| Column | Notes |
|---|---|
| `professional_profile_id` | FK — a CV is always generated *from* a Professional Profile |
| `template_id` | FK to `cv_templates` — which template rendered this version |
| `version` | integer, incrementing per profile |
| `status` | `generating` \| `ready` \| `failed` |
| `snapshot` | jsonb — **source of truth for this version's content**: a frozen, structured copy of the resolved profile content *at render time*, independent of any template, so a historical CV remains reproducible (and re-renderable through a different template) even if master data changes later |
| `file_path` | Supabase Storage path to the **exported PDF** (private bucket, see `SECURITY.md` §3) — a derived rendering of `snapshot` + `template_id`, not an independently authored artifact |
| `generated_by` | `user` \| `ai` — provenance of the render trigger |
| `created_at` | immutable once set — CVs are not edited in place, a new version is generated |

### `documents`
Generic uploaded files — source resumes for parsing, certificates, portfolio files. Distinct from `cvs` (which are *generated*, not uploaded).

Per **ADR-006**, every upload passes through a staged trust model before it is treated as trusted input to anything, including AI parsing — see `SECURITY.md` §3/§6 and `AI_ARCHITECTURE.md` §4.1 for the full rules this schema supports.

| Column | Notes |
|---|---|
| `user_id` | FK |
| `kind` | `resume_upload` \| `certificate` \| `other` |
| `original_filename` | text — stored for display only, **never** used to derive the storage path |
| `file_path` | Storage path, private bucket, **server-generated** (`{bucket}/{user_id}/{generated_file_id}`) — never derived from user input (ADR-006) |
| `mime_type_declared` | text — as supplied by the client (untrusted) |
| `mime_type_detected` | nullable text — server-side content inspection result (trusted); mismatch vs. declared is a rejection reason |
| `file_size_bytes` | validated against a configured max at upload time |
| `status` | `uploaded` \| `validating` \| `validated` \| `processing` \| `parsed` \| `failed` \| `rejected` \| `quarantined` — full trust-lifecycle state machine (ADR-006), supersedes the earlier narrower `parse_status` concept |
| `rejection_reason` | nullable text — populated when `status = rejected`/`quarantined` (e.g. `disallowed_type`, `size_exceeded`, `mime_mismatch`, `scan_flagged`) |
| `created_at`, `deleted_at` | |

AI parsing (`AI_ARCHITECTURE.md` §4.1–4.2) is only invoked once a document reaches `validated`/`processing` — never on a raw `uploaded` row.

---

## 7. Jobs & Matching — target design; simpler global tables exist

The live `jobs` and `job_matches` tables differ from the target below: jobs use `position` and active/expired/unverified status; matches have one row per job and no user/profile ownership. The offline baseline intentionally preserves that defect for a forward fix.

### `jobs`
| Column | Notes |
|---|---|
| `user_id` | FK — jobs are tracked per user (no shared public job board in scope, per `SDD.md` §5) |
| `source_url` | nullable |
| `title`, `company`, `location`, `description_raw` | |
| `parsed_requirements` | jsonb — structured output of job parsing (skills, seniority, must-haves) |
| `status` | `saved` \| `applied` \| `archived` |
| `created_at` | |

**`parsed_requirements` is AI-parsed but does *not* go through `ai_suggestions`** — see `AI_ARCHITECTURE.md` §2/§4.3 for the definitive rule distinguishing job-posting data (this table) from the user's own professional facts (§4/§9 below). Matching (§ below) reads only the current, possibly-corrected value of this column — it never re-derives from the raw job description at match time.

**Provenance requirement (design-level, exact columns not yet fixed)**: whatever shape this table's migration ultimately takes, it must be able to distinguish, at minimum:
- requirements entered manually (no AI involvement);
- requirements that are AI-parsed and still as the AI produced them;
- requirements that were AI-parsed and have since been corrected by the user.

It must also support parser traceability when applicable — provider, model, prompt/version, and a parsing timestamp — mirroring the traceability `ai_suggestions` already requires (§9) for scope-A AI output, even though this table itself is out of scope for `ai_suggestions` (§ above, `AI_ARCHITECTURE.md` §2/§4.3).

**Not decided here**: whether this is modeled as typed columns (e.g. something like a `parsed_by`/`parsed_at` pair), structured `jsonb` metadata alongside `parsed_requirements`, or another approach. That decision — and the actual migration — is made in Phase 5A when `jobs` is designed and built, not in this document. Treat any specific column name in this section as illustrative only until then.

### `job_matches`
Per **ADR-003**: matching is on-demand with staleness invalidation, not auto-recomputed on every relevant change.

| Column | Notes |
|---|---|
| `job_id`, `professional_profile_id` | FKs |
| `score` | numeric 0–100 — deterministic structural score, computed before any AI narrative (`AI_ARCHITECTURE.md` §3) |
| `matched_facts` | jsonb — list of master-data references that support the score (skill IDs, experience IDs) |
| `gaps` | jsonb — requirements not met, stated factually ("no match found for X"), never fabricated |
| `explanation` | nullable text — human-readable rationale, generated **only** from `matched_facts`/`gaps`, never free-floating AI prose (see `AI_ARCHITECTURE.md` §3); nullable because generating it is a separate, optional step from computing the score, not automatic on every recompute |
| `is_stale` | boolean, default `false` — flipped to `true` by lightweight invalidation logic when referenced master data, Professional Profile selections, or job requirements change; flipping this **never** triggers recomputation itself (ADR-003) |
| `invalidated_at` | nullable timestamptz — when staleness was marked |
| `computed_at` | timestamptz — matches are recomputed (a fresh row/update), not edited in place; recomputation happens only on explicit user request or when a product flow requires a fresh score |

---

## 8. Applications — target design; partial tracking exists

The live `applications` table exists with user/job ownership and date fields. `application_events` and artifact version references below remain target design, not implemented behavior.

### `applications`
| Column | Notes |
|---|---|
| `user_id`, `job_id`, `professional_profile_id` | FKs |
| `cv_id`, `cover_letter_id` | nullable FKs — the exact artifacts submitted |
| `status` | `draft` \| `submitted` \| `interviewing` \| `offer` \| `rejected` \| `withdrawn` |
| `applied_at` | nullable |
| `created_at`, `updated_at` | |

### `application_events`
**Append-only** audit trail of status changes — INSERT-only, no UPDATE/DELETE, per the Swiss DSG/nDSG audit-log requirement in the master engineering standard.

| Column | Notes |
|---|---|
| `application_id` | FK |
| `event_type` | `status_change` \| `note_added` \| `document_attached` |
| `from_status`, `to_status` | nullable |
| `actor` | `user` \| `system` |
| `created_at` | |

### `cover_letters`
Same pattern as `cvs`: versioned, generated artifact, `snapshot` jsonb, `status`, tied to a `professional_profile_id` and optionally a `job_id`.

---

### 8.0 `hidden_jobs` — per-user «remove from my radar» — **IMPLEMENTED (2026-10-24)**

- Migration `20261024080000_hidden_jobs`: `(user_id → auth.users, job_id → jobs, created_at)`, primary key `(user_id, job_id)`, both FKs `on delete cascade`. RLS enabled **and forced**; `authenticated` has `select, insert, delete` only (no update), `anon` nothing.
- Policies: select/delete `user_id = auth.uid()`; insert additionally requires the job to be visible to the caller (the `jobs_read_authenticated` policy applies inside the check), so another user's private job can never be referenced.
- Used by «Eliminar» on the radar: own jobs not yet sent are deleted through `delete_user_job`; shared catalogue jobs and jobs with a sent application are hidden for the caller only (other users unaffected, history kept) and can be restored from the «Ocultas» view. Domain: `src/lib/domain/jobs/delete.ts`. Until the migration is applied, `/jobs` treats the missing table as «hiding unavailable»: the radar still loads and only own deletable jobs get a checkbox. Test: `supabase/tests/hidden_jobs.test.sql`.

### 8.1 User-added jobs (link import and external applications) — **IMPLEMENTED (2026-10-14)**

- `jobpilot.import_user_job(p_job jsonb) returns uuid` — `SECURITY DEFINER`, `search_path=''`, executable by `authenticated` only (revoked from `anon`/`public`). The owner is always `auth.uid()`; the payload cannot set it.
- `jobpilot.delete_user_job(p_job uuid) returns void` — `SECURITY DEFINER`, `search_path=''`, `authenticated` only. Deletes a job only when `owner_user_id = auth.uid()` (alerts, links, manual entries) and no application for it is `applied/interview/rejected/offer`; shared catalogue jobs are never user-deletable. Cascades to the caller's favourites, drafts, notes and match rows.
- *2026-10-23 (`job_company_address`):* `jobs.company_address` (text, 1–300, nullable) keeps the employer's postal address stated in the posting, apart from `location` (the workplace, e.g. «Anstellungsort: Basel»); agencies and footers often give an office that is not the workplace. Used only for the letter's recipient block. `import_user_job` accepts the optional `companyAddress` key (a re-import without it keeps the stored value); `enrich_user_job` gained optional `p_location` and `p_address` (null keeps the stored value) and the 3-argument overload was replaced. Test: `supabase/tests/job_company_address.test.sql`.
- *2026-10-28 (`enrich_user_job_workload`, pending owner approval):* `enrich_user_job` gains optional `p_workload` (≤ 50 chars, null keeps the stored value) so a pasted posting that completes an own alert stores its workload; the 5-argument overload is replaced. Test: `supabase/tests/enrich_user_job_workload.test.sql`. Not applied to the shared project until the owner approves.
- `jobpilot.enrich_user_job(p_job uuid, p_skills jsonb, p_summary text, p_location text default null, p_address text default null, p_workload text default null) returns void` — `SECURITY DEFINER`, `search_path=''`, `authenticated` only. «Verificar encaje»: replaces `key_skills` (≤ 40 strings, 1–60 chars) and, when given, `description_summary` (≤ 2000) of a job with `owner_user_id = auth.uid()`; shared catalogue rows and other users' rows fail with "Job not found". See `docs/MATCHING.md`.
- Creates a private job (`owner_user_id` = caller, `source_key='user-link'`) from a pasted link (`verification_method='user_link'`, `verified_url` = link) or a manual entry without link (`user_manual`, `verified_url` null, `direct_job_url` empty).
- Idempotent: fingerprint `link:<owner>:md5(url without fragment/trailing slash)` or `manual:<owner>:md5(company|title)`; the upsert only touches rows of the same owner.
- Validation in SQL (title 2–300, https URL ≤ 2000, ≤ 40 skills of 1–60 chars, ISO date) and a limit of 60 user-added jobs per rolling day.
- The page is fetched server-side in `src/lib/domain/jobs/import.ts` (public https only, DNS checked against private ranges on every redirect, 8 s timeout, 2 MB cap) and parsed from schema.org `JobPosting` JSON-LD, then page metadata. Nothing is stored until the user confirms the draft.
- Tests: `supabase/tests/link_import.test.sql` (privileges, owner derivation, spoofing, idempotency, validation, cross-tenant read, anon denial) and `src/lib/domain/jobs/link-import.test.ts`.

## 9. AI Review Queue — **IMPLEMENTED**

Implemented by `20260907073425_jobpilot_ai_review_gate.sql`; RLS is enabled and forced. The application review workflow is the next delivery step.

### `ai_suggestions`
The table every AI output **that could become a fact about the user, or a submitted artifact,** passes through before it can affect master data, profile content, or a submitted artifact. This is the operational implementation of "AI-generated data requires user review" and "AI must never invent facts." **Job-posting parsing (`jobs.parsed_requirements`, §7) explicitly does not use this table** — see `AI_ARCHITECTURE.md` §2/§4.3 for the definitive rule and why the two are different.

| Column | Notes |
|---|---|
| `user_id` | FK |
| `kind` | `document_extraction` \| `profile_emphasis` \| `cover_letter_draft` \| `match_explanation` |
| `source_document_id` | nullable FK to `documents` (for extraction) |
| `target_table`, `target_field` | nullable — where this would land if approved (e.g. `master_work_experiences`, `achievements`) |
| `proposed_value` | jsonb |
| `reviewed_value` | jsonb, nullable — populated when the user edits before approval |
| `provider`, `model`, `prompt_version` | traceability — see `AI_ARCHITECTURE.md` §6 |
| `status` | `pending` \| `approved` \| `edited_and_approved` \| `rejected` |
| `reviewed_at`, `reviewed_by` | |
| `created_at`, `updated_at` | |

### `skill_taxonomy` (deferred — not built in MVP)
Per **ADR-001**, this table is **explicitly not built for MVP**. `master_skills.skill_taxonomy_id` (§4) is reserved as a nullable column now specifically so this table can be introduced later — as a shared lookup (`id`, `canonical_name`, `category`, `aliases`) — and backfilled via `skill_taxonomy_id`, without touching `master_skills.display_name`/`normalized_name`/`slug` or requiring a destructive migration. Do not build this table as part of the current phase.

---

## 10. Embeddings (semantic search) — **APPROVED / NOT YET IMPLEMENTED**

No migration exists for this table yet; `pgvector` is not yet provisioned. Target phase: Phase 6 (`ROADMAP.md`).

### `embeddings`
Generic polymorphic table so any entity can be embedded without a table-per-type explosion.

| Column | Notes |
|---|---|
| `owner_type` | `master_work_experience` \| `job` \| `professional_profile` \| ... |
| `owner_id` | uuid, references the owning row (application-enforced, not a DB FK, since it's polymorphic) |
| `embedding` | `vector` (pgvector extension) |
| `model` | embedding model identifier |
| `created_at` | |

Used for semantic job-to-profile matching beyond keyword/skill overlap — see `AI_ARCHITECTURE.md` §5.

---

## 11. Audit Log (system-wide, compliance) — **APPROVED / NOT YET IMPLEMENTED**

No migration exists for this table yet. Target phase: Phase 7 (`ROADMAP.md`), though nothing blocks building it earlier if a specific feature needs it sooner.

### `audit_log`
Separate from `application_events` (which is domain-specific) — this covers account-level and security-relevant events: login, export, deletion request, service-role access. **INSERT-only.**

| Column | Notes |
|---|---|
| `user_id` | nullable (some events are system-initiated) |
| `event_type` | e.g. `account_deletion_requested`, `data_export`, `service_role_access` |
| `metadata` | jsonb |
| `created_at` | |

See `SECURITY.md` §8 for retention and deletion-lifecycle interaction with this table.

---

## 12. Open Modeling Questions

Resolved by `docs/ADR.md`:

1. ~~Should `master_skills` require the `skill_taxonomy` lookup from day one, or start free-text and backfill?~~ → **ADR-001**: user-entered + normalized, taxonomy deferred, nullable FK reserved.
2. ~~Do CVs need multi-template support in v1?~~ → **ADR-002**: template-based rendering with structured data separate from templates; MVP may ship with a single built-in template, but the schema (`cv_templates`, `template_id`) supports more without migration.
3. ~~Is `job_matches` recomputed on every master-data change or on-demand only?~~ → **ADR-003**: on-demand with staleness invalidation.

Still open (need decisions before migrations are written):

4. Exact production retention period for rejected `ai_suggestions` rows, soft-deleted content, and other purge-eligible data — **ADR-005** establishes the soft-delete + future-purge architecture but explicitly defers the actual numbers to product/legal approval before general availability (`SECURITY.md` §8).
5. Whether `documents.status` (§6) needs a distinct `quarantined`-review UI/workflow in MVP, or whether quarantine is reserved for a future malware-scanning integration with no MVP-facing review surface (ADR-006 reserves the state; the review workflow around it is not yet designed).
6. Exact shape of the `cv_templates` template definition (layout DSL vs. hardcoded React components per template) — an implementation detail deferred to Phase 4 (ADR-002).

---

## 13. Explicitly Not Done Here

- No `CREATE TABLE` statements, no RLS policy SQL, no indexes, no triggers for the **APPROVED / NOT YET IMPLEMENTED** tables in §6–§11. This document is the model to review for those; `supabase/migrations/` implements each one after approval, per `ARCHITECTURE.md`. The **IMPLEMENTED** tables in §3–§5 already have their real `CREATE TABLE`/RLS/trigger SQL in `supabase/migrations/` — this document describes their shape for readability, but the migration file is the source of truth if the two ever disagree.


### Regional catalogue (2026-10-17)

Forward migration `regional_public_catalogue` extends the service-only ingestion lease to `smartrecruiters` and adds invoker RPC `ingest_regional_job_batch(jsonb,integer)`. It writes the existing public catalogue tables only; no new tables, RLS changes, Auth changes or cross-schema writes. Anonymous/authenticated callers cannot execute it.

## Candidate response additions (2026-10-30)
Forward migration 20261030215437_candidate_mail_responses.sql adds account_settings.mail_content_enabled, mail_connections.content_scan_since and application_mail_events.{mailbox_email,sender,subject,body_text,web_url}. Existing owner SELECT RLS is retained and FORCE RLS is asserted. Clients cannot insert/update mail events. record_application_mail_event is service_role-only, SECURITY INVOKER and bounded/owner-checked; minimal service UPDATE column grants support enrichment and sent package consistency.
correct_user_job_identity is an authenticated SECURITY DEFINER RPC with empty search_path and auth.uid-derived ownership. It locks a private vacancy and related application, refuses sent history, changes only role/employer, and adds a blocking regeneration gap to draft packages. It cannot edit shared vacancies. Its execute privilege is revoked from PUBLIC, anon and service_role. No shared schema or auth.users trigger is changed. Migration presence does not prove production application; see validation evidence.

The follow-up review_mail_event_links migration adds application_mail_events.reviewed_at and an owner-derived review_application_mail_event RPC. Explicit review can correct the job link and kind; application states remain under separate user control. Anonymous/cross-user denial and absence of implicit application-state changes are tested in disposable PostgreSQL.
