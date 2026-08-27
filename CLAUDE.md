# JobPilot AI — Project Instructions for Claude Code

> This file extends the VIDAL ECOSYSTEM master standard (`C:\Users\Max\VIDAL-ECOSYSTEM\CLAUDE.md`). The master standard's stack, commands, and non-negotiable rules apply here unchanged — this file adds JobPilot-AI-specific context on top, it never overrides the master standard.

---

## What This Project Is

JobPilot AI: multi-user SaaS for managing a Master Career Profile, generating tailored Professional Profiles/CVs, and running AI-assisted, explainable job matching and applications. Full context: `docs/SDD.md`.

## Current Status

**Phase 2D — Documentation & Architecture Sync — complete.** A short, code-free phase that aligned `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, and `docs/AI_ARCHITECTURE.md` with the real Phase 2C codebase/database, and resolved a real contradiction about whether job-posting parsing goes through `ai_suggestions` (it doesn't — see `AI_ARCHITECTURE.md` §2/§4.3 for the definitive rule). No ADR was changed. Phase 2C itself:

**Phase 2C — Master Career Profile — complete.** Phase 0 (docs), Phase 1A (scaffold), Phase 1B (Supabase integration, `jobpilot.profiles` live with tested RLS), Phase 2A (app shell + design system + Dashboard), and Phase 2B (first Vercel production deployment) are complete. Phase 2C is now also complete: a minimal email/password login screen (`src/app/login/page.tsx`, no Stitch screen to build against) gates the app via `src/lib/supabase/proxy.ts`; the Master Career Profile is fully CRUD-able by hand across 7 of 8 approved Profile sections (Personal Information, Professional Profiles, Work Experience, Skills, Education, Certifications, Languages — CVs remains a Phase 4 placeholder); and Professional Profiles can include/exclude/order master records via the new `pp_*` junction tables, referencing master data by ID only, never copying it. 11 new tables (6 master + `professional_profiles` + 5 junctions) shipped in migration `jobpilot_phase2c_master_career_profile`, RLS-enabled and forced throughout, mirrored in `supabase/migrations/`. Still no Jobs/Applications/Documents CRUD, no matching, no AI. RLS positive/negative test coverage for all 12 Phase 2C tables is now verified: `supabase/tests/phase2c_rls_isolation.test.sql`, 69/69 assertions passed, zero cross-tenant leaks (see `docs/SECURITY.md` §2). That script is not yet wired into `npm run test`/CI — doing so requires a local Supabase CLI/Docker stack not yet provisioned for this repo (`docs/TESTING.md` §9 forbids pointing automated RLS runs at a shared project) — re-run it by hand after any future policy change; tracked as a non-blocking follow-up in `docs/ROADMAP.md`. See `docs/ROADMAP.md` for live phase tracking. Treat any instruction to "build the app" as scoped to the current roadmap phase unless the user says otherwise — don't jump ahead to later phases (e.g. AI matching UI, document upload) before their prerequisites exist.

## Document Set (read before acting)

| Doc | Answers |
|---|---|
| `docs/SDD.md` | System overview, domain concepts, doc map |
| `docs/STITCH_DESIGN_INVENTORY.md` | What Stitch actually contains (audit, read-only) |
| `docs/DESIGN_NORMALIZATION_PLAN.md` | Canonical visual/UX rules — use this, not raw Stitch screens, for styling decisions |
| `docs/ARCHITECTURE.md` | Folder structure, layering rules, request lifecycle |
| `docs/DATABASE.md` | Proposed domain model (pre-migration) |
| `docs/SECURITY.md` | RLS, storage policy, trust boundaries, secrets — binding |
| `docs/AI_ARCHITECTURE.md` | AI pipeline separation, review-gate, explainable matching |
| `docs/TESTING.md` | Required test types per change |
| `docs/ROADMAP.md` | Phase sequencing |
| `AGENTS.md` | Cross-tool agent conduct (applies to Claude Code too) |

## JobPilot-AI-Specific Non-Negotiables

(In addition to the master standard's SOLID/Clean Architecture/strict typing/security-first rules — these are domain-specific extensions.)

- **Master data vs. tailored views**: Professional Profiles reference Master Career Profile rows by ID, never duplicate field values. This is the core data-integrity guarantee of the product — see `docs/DATABASE.md` §5.
- **AI review gate**: no AI extraction or generation writes directly to master data, a profile, or a submitted artifact. Everything lands in `ai_suggestions` first. See `docs/AI_ARCHITECTURE.md` §2.
- **AI never invents professional facts.** Gaps are surfaced, not filled.
- **Matching is explainable**: scores trace to specific facts, never a bare AI-invented number. See `docs/AI_ARCHITECTURE.md` §3.
- **Provider independence**: only `lib/ai/providers/*` touches a vendor SDK.
- **RLS on every user-data table**, deny-by-default, tested both allow and deny per change (`docs/TESTING.md` §4).
- **Service-role key** is server-only, allowlisted usage per `docs/SECURITY.md` §5 — new service-role-backed endpoints require explicit sign-off, never a unilateral workaround (this specific rule also lives in the ecosystem-level memory of prior incidents — treat it as firm).

## Canonical Product Decisions (approved, do not re-litigate without the user)

- **Desktop navigation**: Dashboard · Jobs · Applications · Documents · Profile, with Help and Settings in the footer.
- **Profile sections**: Personal Information, Professional Profiles, Work Experience, Skills, Education, Certifications, Languages, CVs.
- **Mobile**: must preserve full functional parity with desktop; visual structure may differ (e.g. bottom tab bar vs. sidebar) per `docs/DESIGN_NORMALIZATION_PLAN.md` §3/§14.

## Boundaries for This Phase

- Do not modify the Stitch project.
- Do not build Phase 3 (document upload, AI extraction, `ai_suggestions` review UI) or later-phase features until the user explicitly asks for that specific next step.
- New service-role-backed endpoints require explicit sign-off — never a unilateral workaround (see the master standard's ecosystem-level memory of prior incidents).
