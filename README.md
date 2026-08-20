# JobPilot AI

![Status](https://img.shields.io/badge/status-phase--2b--in--production-brightgreen)
![Stack](https://img.shields.io/badge/stack-Next.js%2016%20%7C%20Supabase%20%7C%20TypeScript-black)
![Compliance](https://img.shields.io/badge/compliance-Swiss%20DSG%2FnDSG-red)
![AI](https://img.shields.io/badge/AI-provider--independent-6E56CF)

Multi-user SaaS for managing a **Master Career Profile**, generating tailored **Professional Profiles** and CVs, and running AI-assisted, **explainable job matching** — with every AI-extracted or AI-generated professional fact subject to explicit user review before it's trusted.

**Live**: https://jobpilot-ai-lake.vercel.app (app shell + Dashboard demo only — no real data yet)

---

## Status

**Phase 2B — First Vercel Deployment.** Phase 0 (docs), Phase 1A (scaffold + GitHub repo), Phase 1B (Supabase integration, `jobpilot.profiles` live with tested RLS), and Phase 2A (app shell + design system + Dashboard) are complete. Phase 2B is now also complete: the app is **live in production** at **https://jobpilot-ai-lake.vercel.app** (Vercel project `jobpilot-ai`, team `vidal-renaos-projects`), all 8 routes smoke-tested, no secrets exposed. Two real defects found during verification were fixed and redeployed: a mobile top-bar horizontal overflow, and Material Symbols icons rendering as literal text instead of glyphs (now rendered via Unicode codepoint). 28 component/navigation smoke tests pass via Vitest. No login/register UI exists (Stitch has none to build against). No Jobs/Applications/Documents CRUD, matching, or AI exist yet. See `docs/ROADMAP.md` for live phase tracking.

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
| Database/Auth/Storage | Supabase (PostgreSQL + Auth + Storage) — **connected**: ref `upuhppsbolpdpaighzfq`, region `eu-central-2`, dedicated schema `jobpilot` (`jobpilot.profiles` live). `@supabase/supabase-js` 2.112.3 + `@supabase/ssr` 0.12.4. See `docs/ARCHITECTURE.md` §8. |
| Row Level Security | Implemented on `jobpilot.profiles`, verified with positive/negative tests — see `docs/SECURITY.md` §2 |
| Vector search | pgvector — planned, not yet provisioned |
| i18n | next-intl (ES/DE/EN) — not yet added |
| Animation | Framer Motion — not yet added |
| Deployment | Vercel — **live in production**: https://jobpilot-ai-lake.vercel.app |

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

Copy `.env.example` to `.env.local` and fill in the Supabase project URL/publishable key to connect locally (see `docs/ARCHITECTURE.md` §8) — the app shell renders fine without it since Phase 2A uses static demo data, not live queries.

---

## Contributing / Working in This Repo

Read [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) before making changes — both define non-negotiable rules (RLS, review-gate, provider independence, no secrets in client code) that apply to every contribution, human or AI-assisted.
