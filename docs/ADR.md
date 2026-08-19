# JobPilot AI — Architecture Decision Records

> Approved MVP engineering decisions. Each ADR is binding once recorded here — implementation must follow it unless a new ADR supersedes it. This log is additive: superseded decisions are marked, not deleted, per the master standard's "document decisions" rule.

Format: Context → Decision → Consequences → Alternatives Considered.

---

## ADR-001: User-Entered, Normalized Skills (No Global Taxonomy in MVP)

**Status**: Accepted

**Context**
`DATABASE.md` originally proposed `master_skills` as either free text or an FK to a shared `skill_taxonomy` lookup, flagged as an open question (§12.1): building a global taxonomy up front is slow and speculative; pure free text causes matching drift ("JS" vs "JavaScript" vs "Javascript").

**Decision**
- MVP uses **user-entered skills**, not a pre-built global taxonomy.
- Every skill is stored with three fields: **display name** (exactly as the user typed it), **normalized name** (lowercased, trimmed, punctuation-normalized — used for matching/comparison), and a **slug** (URL/key-safe form, used where a stable identifier is useful, e.g. grouping or future taxonomy linkage).
- No `skill_taxonomy` table is built in MVP.
- The schema reserves a **nullable** future link (a `skill_taxonomy_id` column, unpopulated in MVP) so a canonical taxonomy can be introduced later by backfilling that column — never by restructuring `master_skills` or renaming/dropping the name columns.

**Consequences**
- Faster to ship; no upfront taxonomy curation work.
- Matching quality for skills depends on normalization quality, not curated canonical terms — acceptable for MVP, revisited if match quality data shows it's a problem.
- Zero destructive migration risk when a taxonomy is introduced later — it's an additive column + backfill, not a schema rewrite.

**Alternatives Considered**
- *Build a small curated taxonomy now*: rejected — delivery cost not justified before real usage data exists.
- *Pure free text, no normalization*: rejected — normalization is nearly free to add now and directly improves matching (`AI_ARCHITECTURE.md` §3) and dedup UX; deferring it would mean a data-cleanup migration later, which is exactly the destructive-change risk this ADR avoids.

**Affects**: `DATABASE.md` §4 (`master_skills`), §9 (`skill_taxonomy`), §12.

---

## ADR-002: Template-Based CV Rendering, Structured Data Separate from Templates

**Status**: Accepted

**Context**
`DATABASE.md` §6 and `ARCHITECTURE.md` §10 left CV rendering approach open: whether a CV is fundamentally a PDF blob or structured data with a renderer.

**Decision**
- Career data and CV content **remain structured data** end-to-end. A generated CV is never *only* a PDF — the PDF is one rendered output of structured content, not the source of truth.
- CV generation is **template-based**: structured CV content (resolved from a Professional Profile's selected/ordered master-data references, per `DATABASE.md` §5) is rendered through a React/HTML template, then exported to PDF.
- **Templates and career data are strictly separate.** A template is presentation logic (layout, typography, section ordering rules) with no user data embedded in it; career data is content with no presentation logic embedded in it. The same structured CV content can be re-rendered through a different template without re-deriving the data.
- `cvs.snapshot` (structured, jsonb) remains the source of truth for a given generated version; `cvs.file_path` is the *rendered artifact* (the exported PDF), derived from `snapshot` + a `template_id`, not authored independently.
- A new `cv_templates` entity is introduced (id, name, description, active/version) — referenced by `cvs.template_id`.

**Consequences**
- Re-rendering, re-styling, or re-exporting a historical CV in a different template is possible without re-collecting data.
- PDF export becomes a rendering step (structured data + template → PDF), decoupled from data modeling — the specific PDF library/service is an implementation detail chosen during Phase 4, not a schema decision.
- Slightly more upfront modeling (a `cv_templates` table, a `template_id` FK) than "just generate a PDF," but avoids ever being locked into unstructured output.

**Alternatives Considered**
- *Generate CVs as PDF-only artifacts*: rejected — violates the explicit MVP requirement that generated CVs must not exist only as PDFs, and would block future re-templating/re-export without redoing AI/data work.
- *Store structured content but hardcode one template in application code with no `cv_templates` entity*: acceptable as an MVP *implementation* shortcut (a single built-in template), but the schema still reserves `template_id` so a second template is additive, not a migration.

**Affects**: `DATABASE.md` §6 (`cvs`, new `cv_templates`), `ARCHITECTURE.md` §10, `ROADMAP.md` Phase 4.

---

## ADR-003: On-Demand Match Recomputation with Staleness Invalidation

**Status**: Accepted

**Context**
`DATABASE.md` §12.3 left open whether `job_matches` recomputes automatically on every relevant data change (event-driven) or only on demand. Automatic recomputation on every change risks uncontrolled AI/compute cost as master data, Professional Profile selections, or job requirements change frequently during profile-building.

**Decision**
- Matching uses **on-demand recomputation with invalidation**, not automatic recomputation.
- When Master Career Profile data referenced by a profile, a Professional Profile's selections, or a job's `parsed_requirements` change, the system **marks affected `job_matches` rows as stale** (`is_stale = true`, with an `invalidated_at` timestamp) — it does **not** automatically re-run scoring or any AI narrative generation.
- A stale match is recomputed only when: (a) the user explicitly requests a refresh, or (b) a product flow requires a fresh score to proceed (e.g. entering the Apply wizard, viewing Job Match Details for a stale match).
- Within a recompute, the **deterministic scoring layer always runs first** (`AI_ARCHITECTURE.md` §3.2, structural comparison); the optional AI narrative (`explanation` text, §3.5) is generated only after a fresh score exists, and only when the UI actually needs the explanation shown — recomputing a score does not unconditionally trigger the more expensive narrative step.
- The UI surfaces staleness explicitly (e.g. "Match may be outdated — refresh" per `DESIGN_NORMALIZATION_PLAN.md`-style badge treatment) rather than silently showing a possibly-wrong score as if it were current.

**Consequences**
- Predictable, bounded AI/compute cost — no background fan-out of expensive recomputation triggered by routine data edits.
- Users may see a stale badge until they act — acceptable tradeoff, and more honest than a silently-wrong "fresh-looking" score.
- Requires an invalidation mechanism (a lightweight trigger or domain-logic hook on the relevant write paths) that only flips `is_stale`, never invokes matching itself — keeping invalidation cheap and decoupled from computation.

**Alternatives Considered**
- *Event-driven auto-recompute on every relevant change*: rejected — uncontrolled cost, especially during active profile editing where many small changes happen in sequence.
- *No invalidation at all, recompute only when user clicks "match"*: rejected — risks showing a confidently-wrong score with no signal that it's out of date, undermining the explainability principle.

**Affects**: `DATABASE.md` §7 (`job_matches`), `AI_ARCHITECTURE.md` §3, `ARCHITECTURE.md` §5, `ROADMAP.md` Phase 5.

---

## ADR-004: Supabase Edge Functions for MVP Background Processing (No External Queue Yet)

**Status**: Accepted

**Context**
`ARCHITECTURE.md` §5 and §10 left the background-job runner choice open (Edge Functions vs. external queue) for operations unsafe to run synchronously in a request: document parsing, job parsing at scale, match recomputation, embedding generation.

**Decision**
- MVP background/asynchronous server-side processing uses **Supabase Edge Functions**.
- **No external queue infrastructure** (e.g. a dedicated message broker/job runner) is introduced in MVP.
- The abstraction boundary is designed so a durable queue/job runner can be added later without a rewrite: background-triggering code calls an internal **job-dispatch interface** (conceptually, "enqueue this unit of work"), not a direct Edge Function invocation scattered through domain code — the current implementation of that interface happens to invoke an Edge Function directly (or via a lightweight status-column-plus-trigger pattern), but callers don't know or depend on that.
- Status/progress is tracked via status columns on the owning row (e.g. `documents.parse_status`, `job_matches.is_stale`/`computed_at`) that the UI polls or subscribes to via Supabase Realtime — not via a separate job-tracking system.

**Consequences**
- No new infrastructure to operate/pay for before there's real load to justify it.
- Edge Functions have execution-time and concurrency limits that a durable queue wouldn't — acceptable for MVP volumes; revisit if document-processing or AI workload volume grows enough to hit those limits (flagged in Roadmap as a trigger condition, not a fixed date).
- The job-dispatch interface adds a small amount of indirection now, which is the deliberate cost of avoiding a rewrite later — this is not speculative over-engineering, it's the one seam this decision explicitly requires.

**Alternatives Considered**
- *External queue (e.g. a managed message queue/worker service) from day one*: rejected — infrastructure and operational cost not justified before MVP traffic exists.
- *No abstraction, call Edge Functions directly everywhere needed*: rejected — would make introducing a durable queue later a cross-cutting rewrite instead of an implementation swap behind one interface.

**Affects**: `ARCHITECTURE.md` §5, §10, `SECURITY.md` §5 (service-role usage in background jobs), `ROADMAP.md` Phase 3/5.

---

## ADR-005: Soft Deletion with Deferred Retention Periods (Legal/Product Approval Required Before Launch)

**Status**: Accepted (retention periods themselves remain **open**, see Consequences)

**Context**
`SECURITY.md` §8 proposed specific retention numbers (30 days soft-delete, 90 days rejected suggestions) as recommendations pending confirmation. Inventing binding legal retention periods without product/legal input risks both over-promising (numbers that don't hold up under DSG/nDSG review) and under-protecting users.

**Decision**
- **Soft deletion** is used wherever recovery is plausibly useful to the user: work experience entries, documents, professional profiles, CVs/cover letters, and other user-facing content use `deleted_at` rather than immediate hard delete.
- A **future purge process** is defined at the architecture level (not yet implemented) covering:
  1. Deleted account data (full account-deletion cascade, `SECURITY.md` §8).
  2. Deleted documents (Storage objects + metadata rows).
  3. Rejected `ai_suggestions` rows.
  4. Generated artifacts (superseded/old `cvs`/`cover_letters` versions, if a retention limit on historical versions is later adopted).
- **Exact production retention periods are explicitly NOT decided by this ADR.** Every duration mentioned anywhere in the doc set (e.g. "30 days," "90 days") is a **placeholder for engineering design purposes only** and is marked as **requiring product/legal approval before general availability launch** — implementation must make the purge window a configuration value, not a hardcoded assumption, so the real figure can be set later without a schema change.
- No purge job is built in MVP; the schema and soft-delete pattern are what's required now so the purge job is a pure addition later, not a retrofit.

**Consequences**
- Users get a recovery window on destructive actions without the team having to prematurely commit to legally-binding numbers.
- A visible gap exists until real retention periods are approved and a purge job is built — tracked explicitly in `ROADMAP.md` Phase 7 as a pre-launch blocker, not silently deferred.
- Data minimization posture is weaker than final-state until the purge job exists (soft-deleted data technically persists indefinitely in the interim) — acceptable for MVP/pre-launch, not acceptable for general availability.

**Alternatives Considered**
- *Hardcode retention periods now (e.g. 30/90 days) as if final*: rejected — presents unapproved numbers as policy, risking a compliance mismatch discovered late.
- *Hard delete everywhere, no soft-delete window*: rejected — poor UX (no recovery from accidental deletion) and doesn't actually resolve the retention-period question, just removes the safety net around it.

**Affects**: `SECURITY.md` §8, `DATABASE.md` §1.6, `ROADMAP.md` Phase 7.

---

## ADR-006: Staged Upload Trust Model (Pending → Validated → Processing → Trusted)

**Status**: Accepted

**Context**
`SECURITY.md` §3/§6 and `AI_ARCHITECTURE.md` §4.1 treated upload validation and AI parsing as adjacent but didn't formally define the state an uploaded file passes through before it's safe to act on. Malicious or malformed uploads are a real risk (`SECURITY.md` §10 threat model).

**Decision**
Every uploaded document enters a **pending/processing state machine** before it is treated as trusted input to any downstream system, including AI parsing:

```
uploaded → validating → validated → processing → parsed
                     └→ rejected / quarantined (at any validation/processing failure point)
```

The architecture explicitly supports, as first-class concerns (not afterthoughts):
- **Allowed file types** — an explicit allowlist (not a denylist), enforced server-side.
- **MIME validation** — actual content-type inspection, not trusting the client-supplied MIME string.
- **Extension validation** — filename extension checked against the same allowlist, cross-checked against the MIME result (mismatch is a rejection reason, not a warning).
- **Maximum file size** — enforced server-side before the file is fully accepted, not just client-side UX.
- **Secure generated storage paths** — the stored object path is server-generated (e.g. `{bucket}/{user_id}/{generated_file_id}`), never derived from the user-supplied filename, preventing path traversal/collision and keeping the ownership-by-path convention in `SECURITY.md` §3 intact.
- **Private buckets** — uploads are never placed in a publicly readable bucket, consistent with existing storage policy.
- **Processing status** — the `documents.parse_status` column (already proposed in `DATABASE.md` §6) is extended to reflect this full state machine, not just parsing sub-states.
- **Future malware scanning integration** — the state machine reserves an explicit point (between `validated` and `processing`) where a malware-scan step can be inserted later without restructuring the flow; MVP does not implement scanning itself but does not skip the state that would hold it either.
- **Rejection/quarantine states** — a file that fails any check lands in a terminal `rejected` (auto-handled, e.g. bad MIME/size) or `quarantined` (held for review, e.g. reserved for future scan-flagged content) state — it is never silently dropped nor silently treated as valid.

**AI parsing (`AI_ARCHITECTURE.md` §4.1–4.2) is only invoked once a document reaches `validated`/`processing` — never on a raw, unvalidated upload.** This is a hard ordering requirement, not a best-effort guideline.

**Consequences**
- Slightly more implementation surface than "accept upload, parse immediately," but closes the gap between "a file exists in storage" and "a file is safe to feed to AI parsing or trust for extraction."
- Sets up the exact seam needed for future malware scanning without a later redesign.
- Requires `documents.parse_status` (or a renamed/expanded status column) to model more states than the original 5-value enum in `DATABASE.md` §6 — an additive schema change, not destructive.

**Alternatives Considered**
- *Validate synchronously inline, no explicit state machine*: rejected — doesn't scale to adding malware scanning later, and doesn't give the UI a principled way to show "processing" vs. "rejected" vs. "ready."
- *Trust client-side validation and skip server re-validation*: rejected outright — directly contradicts `SECURITY.md` §4 (browser is always untrusted) and §6 (validate at the boundary).

**Affects**: `DATABASE.md` §6 (`documents`), `SECURITY.md` §3, §6, `AI_ARCHITECTURE.md` §4.1, `ROADMAP.md` Phase 3.

---

## Index

| ADR | Title | Status |
|---|---|---|
| [001](#adr-001-user-entered-normalized-skills-no-global-taxonomy-in-mvp) | User-entered, normalized skills (no global taxonomy in MVP) | Accepted |
| [002](#adr-002-template-based-cv-rendering-structured-data-separate-from-templates) | Template-based CV rendering, structured data separate from templates | Accepted |
| [003](#adr-003-on-demand-match-recomputation-with-staleness-invalidation) | On-demand match recomputation with staleness invalidation | Accepted |
| [004](#adr-004-supabase-edge-functions-for-mvp-background-processing-no-external-queue-yet) | Supabase Edge Functions for MVP background processing (no external queue yet) | Accepted |
| [005](#adr-005-soft-deletion-with-deferred-retention-periods-legalproduct-approval-required-before-launch) | Soft deletion with deferred retention periods (legal/product approval required before launch) | Accepted — retention periods open |
| [006](#adr-006-staged-upload-trust-model-pending--validated--processing--trusted) | Staged upload trust model (pending → validated → processing → trusted) | Accepted |
