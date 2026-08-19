# JobPilot AI

![Status](https://img.shields.io/badge/status-foundation--phase-blue)
![Stack](https://img.shields.io/badge/stack-Next.js%2015%20%7C%20Supabase%20%7C%20TypeScript-black)
![Compliance](https://img.shields.io/badge/compliance-Swiss%20DSG%2FnDSG-red)
![AI](https://img.shields.io/badge/AI-provider--independent-6E56CF)

Multi-user SaaS for managing a **Master Career Profile**, generating tailored **Professional Profiles** and CVs, and running AI-assisted, **explainable job matching** — with every AI-extracted or AI-generated professional fact subject to explicit user review before it's trusted.

---

## Status

**Foundation / documentation phase.** No application code, no Supabase connection, no Next.js scaffold yet. The engineering foundation (this document set) is being reviewed before implementation begins. See `docs/ROADMAP.md` for live phase tracking.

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

Next.js 15 (App Router, RSC) · TypeScript (strict) · Supabase (PostgreSQL + Auth + Storage) · Row Level Security · pgvector · Tailwind CSS v4 · next-intl (ES/DE/EN) · Framer Motion · Vercel.

Full detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Getting Started

Not yet — this project has no scaffold. Setup instructions will be added here once Phase 1 (`docs/ROADMAP.md`) begins: Next.js initialization, Supabase project provisioning, and environment configuration (`.env.example` documents the expected variables in the meantime).

---

## Contributing / Working in This Repo

Read [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) before making changes — both define non-negotiable rules (RLS, review-gate, provider independence, no secrets in client code) that apply to every contribution, human or AI-assisted.
