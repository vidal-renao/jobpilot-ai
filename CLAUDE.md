# JobPilot AI — Project Instructions for Claude Code

> This file extends the VIDAL ECOSYSTEM master standard (`C:\Users\Max\VIDAL-ECOSYSTEM\CLAUDE.md`). The master standard's stack, commands, and non-negotiable rules apply here unchanged — this file adds JobPilot-AI-specific context on top, it never overrides the master standard.

---

## What This Project Is

JobPilot AI: multi-user SaaS for managing a Master Career Profile, generating tailored Professional Profiles/CVs, and running AI-assisted, explainable job matching and applications. Full context: `docs/SDD.md`.

## Current Status

**Phase 2B — First Vercel Deployment — complete.** Phase 0 (docs), Phase 1A (scaffold), Phase 1B (Supabase integration, `jobpilot.profiles` live with tested RLS), and Phase 2A (app shell + design system + Dashboard) are complete. The app is now **live in production**: https://jobpilot-ai-lake.vercel.app (Vercel project `jobpilot-ai`, team `vidal-renaos-projects`). Two real defects found during deployment verification were fixed and redeployed: a mobile top-bar overflow and a Material Symbols icon-rendering issue (now codepoint-based, not ligature-based). No login/register UI (none in Stitch to build against), no Jobs/Applications/Documents CRUD, no matching, no AI, no new Supabase tables yet. See `docs/ROADMAP.md` for live phase tracking. Treat any instruction to "build the app" as scoped to the current roadmap phase unless the user says otherwise — don't jump ahead to later phases (e.g. AI matching UI) before their prerequisites (e.g. Master Career Profile CRUD) exist.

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
- Do not connect to Supabase or provision a project.
- Do not scaffold Next.js or generate application code.
- Do not write migrations.

...until the user explicitly asks for that specific next step — these were deliberately deferred to keep the engineering foundation reviewable before implementation begins.
