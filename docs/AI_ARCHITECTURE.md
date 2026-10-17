# JobPilot AI — AI Architecture

> Current implementation: read [Project status](PROJECT_STATUS.md). The provider interface, vendor adapters and several pipelines below describe target architecture, not implemented LLM integrations. Current PDF extraction and application templates are deterministic. Contributor roles in [Shared contributor agents](AI_AGENTS.md) are separate from this application subsystem.

> Defines how AI is used, how it's kept honest, and how it stays provider-independent. Pairs with `DATABASE.md` §9 (`ai_suggestions`) and `SECURITY.md` §7 (document privacy / provider data handling).
> MVP decisions affecting this document are recorded in `docs/ADR.md` (ADR-003 match recomputation, ADR-004 background processing, ADR-006 upload trust model) — this document reflects those decisions.

---

## 0. Governing Rules

1. **AI must never invent professional facts.** Every generated claim about the user's experience is grounded in Master Career Profile data or explicitly flagged as a gap, never fabricated to fill a hole.
2. **AI-extracted or AI-generated professional data always requires user review** before it affects master data, a Professional Profile, or a submitted application artifact. This applies to any AI output that could become a fact *about the user* — see §2's precise scope and the one narrow, explicitly-defined exception in §2.1.
3. **Job matching is explainable.** Every match score traces back to specific facts (matched skills/experience) and specific gaps — never an opaque number.
4. **Provider-independent.** No feature is built against a specific vendor SDK's shape. All AI capability is consumed through one internal interface (`ProviderAdapter`), so the provider (Anthropic, or another) can be swapped without touching feature code.

---

## 1. Provider Abstraction Layer

```
lib/ai/
├── provider.ts          # ProviderAdapter interface + provider registry
├── providers/
│   └── anthropic.ts      # concrete adapter — the only file importing the Anthropic SDK
├── parsing/               # document + CV + job parsing pipelines
├── matching/               # job-to-profile matching
├── generation/             # CV tailoring text, cover letters, match explanations
└── embeddings/              # vector generation for semantic search
```

**`ProviderAdapter` interface (conceptual, not code yet)**:
- `extractStructuredData(input, schema)` — parsing (returns typed, schema-validated JSON only, never free prose for structured tasks).
- `generateText(prompt, context, constraints)` — generation (cover letters, tailored bullets, explanations).
- `embed(text)` — embeddings.
- Every method returns a normalized result type + normalized error type (`AIProviderError`), regardless of which vendor is behind it — per `ARCHITECTURE.md` §7.

**Rules**:
- Feature code (`lib/domain/*`) calls `lib/ai/{parsing,matching,generation,embeddings}`, never `lib/ai/providers/*` directly.
- Only `lib/ai/providers/anthropic.ts` (and future provider files) imports a vendor SDK.
- Default provider is Anthropic Claude; provider selection is a config value (`AI_PROVIDER` env var), not a hardcoded import.
- Provider selection must satisfy the data-handling requirement in `SECURITY.md` §7 (no training on user data, defined retention) before being enabled.

---

## 2. The Review Gate (core anti-hallucination mechanism)

**Definitive scope rule** — this is the single rule for what does and does not go through `ai_suggestions`; every other section in this document defers to it, and no other section should be read as contradicting it:

- **(A) AI output that could become a professional fact about the user**, or a submitted artifact making claims about the user, always passes through `ai_suggestions` and requires explicit human approval before it is trusted. This covers: document/CV extraction (work experience, skills, education, certifications, languages), AI-generated Professional Profile emphasis/bullet phrasing, cover letter drafts, and match explanations. See the state machine below.
- **(B) AI parsing of a job posting's own content** (`jobs.parsed_requirements`, `DATABASE.md` §7) is not a claim about the user, and does **not** go through `ai_suggestions` — it may be written directly to the `jobs` row it describes. This is narrower than it sounds and comes with hard requirements, not a blanket exemption — see §4.3 for the full rule (provenance, correctability, matching only reads the stored/corrected value, and it can never touch Master Career Profile data).
- **(C) A submitted or generated artifact making claims about the user** (a CV, a cover letter, an approved Professional Profile emphasis) is always subject to (A)'s review gate before it is considered final, regardless of how any of its inputs were sourced.

Every AI output covered by (A) passes through the same lifecycle, backed by `ai_suggestions` (`DATABASE.md` §9):

```mermaid
stateDiagram-v2
    [*] --> pending: AI produces output
    pending --> approved: user accepts as-is
    pending --> edited_and_approved: user edits, then accepts
    pending --> rejected: user discards
    approved --> [*]: written to target (master data / profile / artifact)
    edited_and_approved --> [*]: user's edited value written to target
    rejected --> [*]: discarded, nothing written
```

- **Nothing in scope (A) skips this state machine.** Document extraction, tailored bullet phrasing, cover letter drafts, match explanations — all land in `ai_suggestions` first. Job parsing (scope B, §4.3) is explicitly out of scope for this table — see above.
- Within scope (A), the **only** exception is ephemeral, non-persisted output shown purely as a live preview during generation (e.g. streaming a cover letter draft to screen) — it still isn't "final" until the user explicitly saves/approves it, at which point it goes through the same gate.
- `ai_suggestions.target_table`/`target_field` makes the gate generic across every scope-(A) consumer (work experience extraction, skill extraction, etc.) rather than needing a bespoke approval flow per feature.
- Rejected suggestions are retained (not silently deleted) for quality monitoring and abuse detection, per `SECURITY.md` §8 retention rule.

---

## 3. Explainable Job Matching

Matching is a **retrieval + scoring** problem grounded in facts, not a free-text "tell me if this is a good fit" prompt.

### Recomputation model (ADR-003): on-demand with staleness invalidation

- Matching is **not** re-run automatically every time master data, a Professional Profile's selections, or a job's `parsed_requirements` change. Instead, those changes **mark the affected `job_matches` row as stale** (`is_stale = true`, `DATABASE.md` §7) via lightweight invalidation logic — invalidation is cheap (a flag flip) and is decoupled from computation (which is not cheap once AI narration is involved).
- A stale match is recomputed only when the user explicitly requests a refresh, or when a product flow requires a current score to proceed (e.g. opening Job Match Details, entering the Apply wizard).
- This bounds AI/compute cost during active profile editing, where many small changes can happen in quick succession — none of them individually justify a recompute.
- The UI must surface staleness explicitly (a visible "may be outdated" signal) rather than silently showing a possibly-stale score as current.

### Pipeline (executed on a recompute)
1. **Inputs**: `jobs.parsed_requirements` (structured, itself review-gated per §4 below) + the target Professional Profile's resolved data (via its junction tables back to master data).
2. **Structural match — always runs first**: deterministic comparison — required skills present/absent, seniority band, years-of-experience thresholds — computed in code (`lib/domain/matching`), not by asking an LLM to "guess" a percentage. This step alone produces a valid, storable `score`/`matched_facts`/`gaps` — it does not depend on step 5 running.
3. **Semantic match** (supplementary): embedding similarity between job requirement text and master experience/skill text (`lib/ai/embeddings`, §5) — used to catch conceptually-related-but-differently-worded matches (e.g. "led a team" vs. "people management"), contributing to the score but not the sole signal.
4. **Score composition**: structural score is the primary weight; semantic similarity is a secondary, bounded adjustment — never the majority of the score, so results stay explainable and don't drift into "vibes."
5. **`explanation` text generation — optional, separate step, runs after a fresh score exists**: the LLM is used **only** to phrase `matched_facts`/`gaps` (already computed deterministically) into readable prose — it is given the structured facts as input and instructed to describe them, not to independently assess fit. Recomputing a score does **not** unconditionally trigger this step; it runs only when the UI actually needs the explanation shown, keeping the more expensive AI call decoupled from the cheap deterministic recompute (ADR-003). This keeps generation strictly downstream of computed, factual data (governing rule §0.1/§0.3).
6. **Output**: `job_matches.score`, `matched_facts`, `gaps`, and (when generated) `explanation` — stored together so the UI never shows a bare number without its rationale (per `DESIGN_NORMALIZATION_PLAN.md` §8, Match Score badge is always contextualized).

### Why this isn't "just ask the AI"
Asking an LLM to output a single match percentage directly is exactly the failure mode this architecture avoids: unexplainable, unstable across runs, and prone to inventing justifications. Scoring is deterministic and auditable; the LLM's role is strictly narrated presentation of already-true facts.

---

## 4. Pipeline Separation

Each pipeline below is a distinct module in `lib/ai/`, with its own input/output contract and its own test suite (`TESTING.md` §5). They are never merged into one "do everything" AI call.

### 4.1 Document Parsing (`lib/ai/parsing/document.ts`)
- Input: an uploaded file (`documents` row) — resume, cover letter sample, certificate.
- **Hard precondition (ADR-006)**: this pipeline is only ever invoked on a document whose `status` has reached `validated`/`processing` (`SECURITY.md` §3 upload trust model). A document still in `uploaded` or `validating` — or one that landed in `rejected`/`quarantined` — is never handed to this pipeline. This check happens in code, not left to caller discipline.
- Output: raw extracted text + document classification (resume / certificate / other).
- Does **not** attempt structured career-fact extraction itself — hands off to CV Parsing (4.2) if classified as a resume.

### 4.2 CV Parsing (`lib/ai/parsing/cv.ts`)
- Input: extracted resume text (from 4.1).
- Output: structured candidate `ai_suggestions` rows targeting `master_work_experiences`, `master_education`, `master_certifications`, `master_skills`, `master_languages` — one suggestion per discrete fact, so the user can approve/reject/edit at a granular level rather than an all-or-nothing import.
- Schema-validated output only (`extractStructuredData`, §1) — free-form prose extraction is rejected before it reaches the review queue.

### 4.3 Job Parsing (`lib/ai/parsing/job.ts`) — definitive rule (scope B, §2)
- Input: pasted job URL content or manually entered job description text.
- Output: `jobs.parsed_requirements` — structured requirements (required skills, nice-to-haves, seniority, employment type).
- This pipeline **writes directly to the `jobs` row it belongs to — it does not go through `ai_suggestions`** — because it describes the *job posting*, a third-party document, not a claim about the user. The review-gate rule (§2 scope A) protects the user's own professional record; it does not apply to summarizing someone else's text.
- This carve-out is narrow and comes with hard, non-negotiable requirements, not a blanket exemption:
  1. **Provenance is preserved**: the storage must distinguish, at minimum, manually-entered requirements, AI-parsed requirements as produced, and AI-parsed requirements since corrected by the user — plus parser traceability (provider, model, prompt/version, parsing timestamp) when applicable, mirroring what `ai_suggestions` already requires for scope-A output (`DATABASE.md` §9). **The exact modeling (typed columns, structured `jsonb` metadata, or another approach) is not fixed here** — it is decided in Phase 5A together with the real `jobs` migration (`DATABASE.md` §7), not in this document.
  2. **Always shown as AI-parsed**: the UI never presents `parsed_requirements` as if a human authored it when its provenance says otherwise.
  3. **User-correctable**: the user can edit `parsed_requirements` directly; a manual edit updates its provenance to reflect the correction.
  4. **Matching reads only the stored value**: the matching pipeline (§3, §4.4) always consumes the current `jobs.parsed_requirements` as stored (AI-produced or user-corrected) — it never re-parses the raw job description at match time, and never silently prefers a fresher re-parse over a user's correction.
  5. **Never touches Master Career Profile data**: this pipeline has no write path to any `master_*` table, `professional_profiles`, or any `ai_suggestions` row — it is scoped exclusively to the `jobs` row it parses.

### 4.4 Matching (`lib/ai/matching/`)
- See §3. Consumes 4.3's output + master/profile data. Deterministic core, LLM only for narration.
- Invoked on-demand only (ADR-003) — never as a side effect of an unrelated write. Write paths that touch matching *inputs* (master data, profile selections, job requirements) call the lightweight staleness-marking helper in `lib/domain/matching`, not this pipeline directly.

### 4.5 Text Generation (`lib/ai/generation/`)
- Cover letter drafts, tailored bullet phrasing suggestions (`pp_*.emphasis_override` candidates), match explanations (§3.5).
- Every generation call is grounded with the relevant master-data facts injected into context — the prompt structure explicitly instructs the model to only use provided facts and to mark anything it cannot support from the given context as a gap rather than filling it in.
- All output lands in `ai_suggestions` (or is ephemeral-preview-then-gated, §2) — never written directly to `cvs`/`cover_letters`/profile fields.

### 4.6 Embeddings / Semantic Search (`lib/ai/embeddings/`)
- Generates vectors for: master work experience/skill text (for matching, §3.3) and job requirement text.
- Stored in `embeddings` (`DATABASE.md` §10), keyed by `owner_type`/`owner_id`.
- Also powers optional semantic search over the user's own job list/applications (e.g. "find jobs similar to ones I've saved") — a candidate future feature, not required for v1 matching to function (structural matching alone is viable without embeddings; embeddings are an enhancement).

---

## 5. Grounding & Anti-Hallucination Techniques (applied across 4.2–4.5)

- **Context-restricted prompting**: generation prompts include only the specific master-data facts relevant to the task, with explicit instruction that the model may not introduce facts not present in the provided context.
- **Structured output enforcement**: parsing tasks always request schema-validated JSON (via the provider's structured-output/tool-use capability where available), validated again server-side against the Zod schema before it's allowed into `ai_suggestions` — a malformed or schema-violating response is treated as a failure, not "close enough."
- **Gap surfacing over guessing**: prompts explicitly instruct the model to represent missing information as an empty/null field or an explicit "not found" marker rather than inferring a plausible-sounding value.
- **Human-in-the-loop by construction**: the review gate (§2) is the backstop even if a prompt-level safeguard fails — architecture does not rely on prompting alone to prevent bad data from reaching the user's record.

---

## 6. Traceability & Versioning

- Every `ai_suggestions` row records `provider`, `model`, and `prompt_version` (`DATABASE.md` §9).
- Prompt templates live in versioned files (`lib/ai/**/prompts/*.ts` or equivalent), not inline strings scattered through domain code — a `prompt_version` bump accompanies any meaningful prompt change, so past suggestions remain attributable to the exact prompt that produced them.
- This traceability is what makes AI output debuggable and auditable, and is a prerequisite for the AI contract tests in `TESTING.md` §5.

---

## 7. Cost & Latency Considerations (non-binding, informs Roadmap sequencing)

- Structured extraction/parsing calls are the most latency-sensitive (user is waiting on an upload) — candidate for streaming partial results or a clear async status (`documents.status`, §4.1) rather than blocking the UI. MVP runs these as **Supabase Edge Functions** (ADR-004) behind the job-dispatch interface described in `ARCHITECTURE.md` §5 — not a dedicated queue/worker service.
- Matching's deterministic core (§3, step 2) is cheap and can run synchronously on-demand; the semantic/embedding layer and the optional AI narrative (step 5) are the parts worth executing as a background Edge Function step if latency becomes noticeable, without changing the on-demand *triggering* model (ADR-003).
- Generation (cover letters) is naturally a longer-running, user-initiated, streamed interaction — not a candidate for background/silent execution.
- On-demand match recomputation (ADR-003) combined with Edge-Function-based execution (ADR-004) keeps both AI cost and infrastructure footprint bounded for MVP — neither an unpredictable event-driven fan-out nor a standing queue service is needed until real usage data says otherwise.

---

## 8. Explicitly Deferred

- Fine-tuning / custom model training — not planned; provider-independence and prompt-based grounding are the chosen strategy instead.
- Multi-provider simultaneous use (e.g. routing different tasks to different vendors) — architecture supports it (§1) but it is not implemented in v1.
- Automated bias/fairness auditing of generated content — flagged as a pre-launch requirement to define, not solved here.
