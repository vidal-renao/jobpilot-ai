> Current implementation: read [Project status](PROJECT_STATUS.md) first. Early phase-status statements and future designs below are historical/target-state, not a live feature inventory. [Multiuser release](MULTIUSER_RELEASE.md) and later feature documents supersede earlier global-matching/demo behavior. Deployment evidence is recorded separately.

# JobPilot AI — System Design Document (SDD)

> Current evidence (2026-09-26): see [Database reconciliation](DATABASE_RECONCILIATION.md).
> Earlier phase-status statements below are historical, not a certification of
> current production behavior. Matching, documents, AI integrity and dependencies
> still have open blockers. The offline replay does not certify authenticated E2E.

> Historical foundation snapshot: Phase 1A scaffold. Supabase, Vercel and subsequent workspace features now exist; see [Project status](PROJECT_STATUS.md).
> This document is the entry point into the engineering documentation set. Read this first.
> Six MVP architectural decisions (skills, CV rendering, match recomputation, background jobs, data retention, upload security) are approved and recorded in `docs/ADR.md` — this doc set reflects them.

---

## 1. Purpose

JobPilot AI is a multi-user SaaS that helps professionals manage their career data once and reuse it everywhere: a single **Master Career Profile** of verified facts, multiple **Professional Profiles** tailored to different roles/industries, AI-assisted job matching, and AI-assisted application material generation (CVs, cover letters) — with every AI output subject to human review before it becomes fact.

---

## 2. Document Map (source-of-truth hierarchy)

| Layer | Source of truth | Document |
|---|---|---|
| Visual design | **Stitch** (screens, tokens) | `docs/STITCH_DESIGN_INVENTORY.md` |
| Design rules | **Normalization plan** (resolves Stitch inconsistencies) | `docs/DESIGN_NORMALIZATION_PLAN.md` |
| System overview | This document | `docs/SDD.md` |
| Application architecture | **This doc set** | `docs/ARCHITECTURE.md` |
| Data model | `docs/DATABASE.md` |
| Security & compliance | `docs/SECURITY.md` |
| AI system design | `docs/AI_ARCHITECTURE.md` |
| Test strategy | `docs/TESTING.md` |
| Delivery plan | `docs/ROADMAP.md` |
| Approved MVP decisions | `docs/ADR.md` |
| Agent/contributor conduct | `AGENTS.md`, `CLAUDE.md` |
| Current implementation | Dated source/platform inventory | `docs/PROJECT_STATUS.md` |
| Shared contributor roles | Portable role contracts and host adapters | `docs/AI_AGENTS.md`, `docs/agents/` |

**Rule**: Stitch is the visual source of truth (what things look like). The architecture documents in `docs/` are the engineering source of truth (what the system does, how data flows, what is and isn't allowed). When the two conflict, engineering docs win for behavior; Stitch wins for pixels — and any such conflict is a normalization-plan update, not a silent override.

---

## 3. Product Scope (from approved decisions)

### Navigation (desktop, canonical)
Dashboard · Jobs · Applications · Documents · Profile — with Help and Settings in the footer. See `DESIGN_NORMALIZATION_PLAN.md` §2.

### Profile — internal sections
1. Personal Information
2. Professional Profiles
3. Work Experience
4. Skills
5. Education
6. Certifications
7. Languages
8. CVs

These sections map directly to the **Master Career Profile** domain entities (§6 of `DATABASE.md`), except "Professional Profiles" and "CVs," which are *derived* views/artifacts built from master data, not independent fact stores. See §4 below.

### Mobile
Functional parity with desktop is mandatory. Visual structure may differ (e.g. bottom tab bar instead of sidebar, stacked cards instead of tables) — see `DESIGN_NORMALIZATION_PLAN.md` §3 and §14. No feature is desktop-only.

---

## 4. Core Domain Concept: Master Data vs. Tailored Views

This is the single most important modeling decision in the system and constrains everything else (database, AI architecture, security):

- **Master Career Profile** = the factual source of truth for one user: personal info, work experience, education, certifications, skills, languages. Facts here are either user-entered directly or AI-extracted **and then explicitly approved by the user**. Nothing enters the master profile un-reviewed.
- **Professional Profiles** = named, purpose-built *selections and framings* of master data (e.g. "Backend Engineer — DACH market," "Engineering Manager — Remote"). A Professional Profile references master records (which experiences to include, in what order, with what emphasis) — it does **not** copy/duplicate the underlying facts into a second table.
- **CVs** = rendered, versioned documents generated from a Professional Profile at a point in time. Per **ADR-002**, a CV is never *only* a PDF: the structured content (`snapshot`) is the source of truth, and a template renders it to PDF — templates and career data stay strictly separate, so a historical CV can be re-rendered through a different template without redoing any data work. A CV is a *snapshot artifact*, not an editable fact store — editing career facts always happens in the Master Career Profile.
- **AI-extracted or AI-generated content** (parsed resume data, tailored bullet phrasing, cover letter drafts, match explanations) is never written directly into master data or presented as fact. It is staged as a **reviewable suggestion** the user must accept, edit, or reject. See `AI_ARCHITECTURE.md` §2 (review gate).

Why this matters: it prevents fact drift (the classic "I updated my resume but my LinkedIn/other CV still says the old job title" problem), keeps AI hallucination risk contained to a reviewable staging area, and makes explainable matching possible (matches are always traceable to a specific master-data fact, never to invented text).

---

## 5. Non-Goals (explicitly out of scope for now)

- No public job board / no scraping infrastructure design (job ingestion is user-initiated: paste URL or manual entry — matches `STITCH_DESIGN_INVENTORY.md` §1 "Add Job" flow).
- No employer-facing product surface (this is a candidate-side tool only).
- No payments/billing model yet (flagged as a product decision in `DESIGN_NORMALIZATION_PLAN.md` issue #20).
- No mobile native app — mobile means responsive web, per approved decision.
- No multi-language content generation strategy yet beyond the existing `next-intl` ES/DE/EN i18n standard (UI chrome only, not AI content).

---

## 6. Architectural Principles (binding, referenced throughout the doc set)

1. Multi-user SaaS — every table is tenant-scoped, every query respects Row Level Security.
2. Supabase Auth for identity; PostgreSQL for data; Supabase Storage for files.
3. RLS enforced at the database layer — never emulated only in application code.
4. Master Career Profile is the single factual source of truth; Professional Profiles reference it, never duplicate it.
5. AI-generated or AI-extracted professional data always requires explicit user review before becoming fact.
6. AI must never invent professional facts — generation is grounded in master data; gaps are surfaced, not filled.
7. Job matching is explainable — every score has a traceable, factual rationale.
8. AI provider-independent architecture — no direct coupling to one vendor's SDK/API shape in application code.
9. Business logic lives outside UI components (`lib/`, not `components/`).
10. Strict TypeScript everywhere — no `any`, no unsafe casts.
11. All schema changes ship as migrations — no manual/ad-hoc database edits.
12. Security by default — deny-by-default RLS, least-privilege service role usage.
13. No privileged secrets ever reach the client bundle.
14. UI is responsive and accessible (WCAG AA baseline, per `DESIGN_NORMALIZATION_PLAN.md` §15).

---

## 7. High-Level System Diagram

```mermaid
flowchart LR
    subgraph Client["Browser (Next.js RSC/Client)"]
        UI[UI Components]
    end

    subgraph Server["Next.js Server (Vercel)"]
        SA[Server Actions / Route Handlers]
        BL[lib/ — business logic, validation]
        AI[lib/ai — provider-independent AI layer]
    end

    subgraph Supabase["Supabase"]
        Auth[Supabase Auth]
        DB[(PostgreSQL + RLS)]
        Storage[(Supabase Storage)]
    end

    subgraph Providers["AI Providers (interchangeable)"]
        Claude[Anthropic Claude]
        Other[Other providers]
    end

    UI -->|user session| SA
    SA --> BL
    BL --> DB
    BL --> Storage
    BL --> AI
    AI --> Claude
    AI -.-> Other
    UI -->|auth| Auth
    Auth --> DB
```

---

## 8. How to Use This Document Set

- Building a feature? Start at `ARCHITECTURE.md` for where code goes, `DATABASE.md` for what data it touches, `SECURITY.md` for what access rules apply, `AI_ARCHITECTURE.md` if it touches AI, `TESTING.md` for what tests are required.
- Changing the data model? Update `DATABASE.md` first, get it reviewed, then write the migration — never the reverse.
- Unsure whether something is a UI/visual question or an engineering question? Visual → Stitch + `DESIGN_NORMALIZATION_PLAN.md`. Behavioral/data/security → this doc set.
