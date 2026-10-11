# JobPilot AI

![Status](https://img.shields.io/badge/status-phase--2c--master--career--profile-brightgreen)
![Stack](https://img.shields.io/badge/stack-Next.js%2016%20%7C%20Supabase%20%7C%20TypeScript-black)
![Compliance](https://img.shields.io/badge/compliance-Swiss%20DSG%2FnDSG-red)
![AI](https://img.shields.io/badge/AI-provider--independent-6E56CF)

Multi-user SaaS for managing a **Master Career Profile**, generating tailored **Professional Profiles** and CVs, and running AI-assisted, **explainable job matching** — with every AI-extracted or AI-generated professional fact subject to explicit user review before it's trusted.

**Live**: https://jobpilot-ai-lake.vercel.app (app shell + Dashboard demo only — no real data yet)

---

## Status

**Phase 2C — Master Career Profile.** Phase 0 (docs), Phase 1A (scaffold + GitHub repo), Phase 1B (Supabase integration, `jobpilot.profiles` live with tested RLS), Phase 2A (app shell + design system + Dashboard), and Phase 2B (first Vercel production deployment, https://jobpilot-ai-lake.vercel.app) are complete. Phase 2C is now also complete: a minimal Supabase Auth email/password login screen gates the app; the Master Career Profile is fully CRUD-able by hand across Personal Information, Professional Profiles, Work Experience, Skills, Education, Certifications, and Languages (CVs remains a Phase 4 placeholder); and Professional Profiles can include/exclude/order master records via new junction tables that reference master data by ID only, never copying it. 11 new tables shipped with RLS enabled and forced throughout. 28 component/navigation smoke tests still pass via Vitest; RLS isolation for all 12 Phase 2C tables is verified (69/69 assertions passed, zero cross-tenant leaks — `docs/SECURITY.md` §2). No Jobs/Applications/Documents CRUD, matching, or AI exist yet. See `docs/ROADMAP.md` for live phase tracking.

---

## Documentation

| Document | Purpose |
|---|---|
| [`docs/SDD.md`](docs/SDD.md) | System design overview — start here |
| [`docs/STITCH_DESIGN_INVENTORY.md`](docs/STITCH_DESIGN_INVENTORY.md) | Audit of the Stitch visual design project |
| [`docs/DESIGN_NORMALIZATION_PLAN.md`](docs/DESIGN_NORMALIZATION_PLAN.md) | Canonical design rules (resolves Stitch inconsistencies) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Application architecture, folder structure, layering |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Proposed domain model and relationships (pre-migration) |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Tenant isolation, RLS, storage policy, secrets, lifecycle |
| [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md) | AI pipeline design, review-gate, explainable matching |
| [`docs/TESTING.md`](docs/TESTING.md) | Test strategy across unit/integration/RLS/AI/E2E |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Delivery phases |
| [`docs/EMAIL_INGESTION.md`](docs/EMAIL_INGESTION.md) | Job alerts by email: Gmail Apps Script → `/api/inbound/email` |
| [`AGENTS.md`](AGENTS.md) | Conduct rules for AI coding agents working in this repo |
| [`CLAUDE.md`](CLAUDE.md) | Claude Code project instructions (extends the VIDAL ECOSYSTEM master standard) |

**Source-of-truth split**: Stitch is the visual source of truth (pixels); the `docs/` engineering set is the source of truth for behavior, data, and security. See `docs/SDD.md` §2.

---

## Core Product Principles

- **Master Career Profile** — one factual source of truth per user; nothing else duplicates it.
- **Professional Profiles** — multiple tailored views per user, referencing master data by ID, never copying it.
- **AI review gate** — AI-extracted or AI-generated professional data always requires explicit user approval before it becomes fact or a submitted artifact. AI never invents facts.
- **Explainable matching** — every match score traces to specific, factual reasons.
- **Provider-independent AI** — no feature is coupled to one vendor's SDK.
- **Security by default** — Row Level Security on every user-data table, deny-by-default, least-privilege service-role usage, no secrets in client code.

---

## Stack

| Layer | Current |
|---|---|
| Framework | Next.js 16.3.1 (App Router, Turbopack) |
| UI library | React 19.2.8 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Lint | ESLint |
| Testing | Vitest + React Testing Library (component/navigation smoke tests) |
| Runtime | Node 24.x |
| Database/Auth/Storage | Supabase (PostgreSQL + Auth + Storage) — **connected**: ref `upuhppsbolpdpaighzfq`, region `eu-central-2`, dedicated schema `jobpilot`. `jobpilot.profiles` (Phase 1B) plus 11 Phase 2C tables live: `master_personal_info`, `master_work_experiences`, `master_education`, `master_certifications`, `master_skills`, `master_languages`, `professional_profiles`, and junctions `pp_work_experiences`/`pp_education`/`pp_certifications`/`pp_languages`/`pp_skills`. `@supabase/supabase-js` 2.112.3 + `@supabase/ssr` 0.12.4. See `docs/ARCHITECTURE.md` §8. |
| Row Level Security | Enabled + forced on every table above. All 12 Phase 2C tables (plus `jobpilot.profiles`) verified with positive/negative isolation tests — 69/69 assertions passed, zero cross-tenant leaks (`docs/SECURITY.md` §2, `supabase/tests/phase2c_rls_isolation.test.sql`). Not yet wired into CI — see `docs/ROADMAP.md`. |
| Vector search | pgvector — planned, not yet provisioned |
| i18n | next-intl (ES/DE/EN) — not yet added |
| Animation | Framer Motion — not yet added |
| Deployment | Vercel (`fra1`, next to Supabase `eu-central-2`) — **live in production**: https://jobpilot-ai-lake.vercel.app |
| PWA | Installable on Android, iOS/iPadOS, Windows, macOS and ChromeOS: `src/app/manifest.ts`, icons and iOS launch screens in `public/icons/`, service worker `public/sw.js` (hashed assets cache-first, fonts stale-while-revalidate, navigations network-first with an offline page; authenticated pages, RSC and API responses are never cached). "Descargar app" banner with QR code on the Dashboard (QR → public `/install` page with one-tap install where the browser supports it and step-by-step guides for Samsung Internet, Edge, Chrome, iOS/iPadOS and macOS Safari), plus entries in Settings and the mobile menu. |

Full detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Getting Started

Clone the repo, then:

```bash
npm install
npm run dev    # http://localhost:3000 — Dashboard shell with demo data
npm run test   # Vitest component/navigation smoke tests
npm run lint
npx tsc --noEmit
npm run build
```

Copy `.env.example` to `.env.local` and fill in the Supabase project URL/publishable key to connect locally (see `docs/ARCHITECTURE.md` §8). The Dashboard still renders from static demo data (Phase 2A), but `/login` and all `/profile` routes now require a real Supabase connection and an authenticated session (Phase 2C).

---

## Contributing / Working in This Repo

Read [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) before making changes — both define non-negotiable rules (RLS, review-gate, provider independence, no secrets in client code) that apply to every contribution, human or AI-assisted.
