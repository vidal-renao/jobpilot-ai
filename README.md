# JobPilot AI

![Status](https://img.shields.io/badge/status-multiuser--workspace-brightgreen)
![Stack](https://img.shields.io/badge/stack-Next.js%2016%20%7C%20Supabase%20%7C%20TypeScript-black)
![Compliance](https://img.shields.io/badge/compliance-Swiss%20DSG%2FnDSG-red)
![AI](https://img.shields.io/badge/AI-provider--independent-6E56CF)

Multi-user SaaS for managing a **Master Career Profile**, generating tailored **Professional Profiles** and CVs, and running AI-assisted, **explainable job matching** — with every AI-extracted or AI-generated professional fact subject to explicit user review before it's trusted.

**Production**: https://jobpilot-ai-lake.vercel.app — authenticated multiuser workspace.

---

## Status

The repository includes career profiles, private documents/PDF extraction, versioned CVs, explainable selected-skill matching, job discovery/link import, application packages, portfolio sync, mailbox integration and opt-in notifications. Application documents use existing facts and deterministic templates; this is not a claim of deployed LLM generation or automatic application submission.

Start with [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) for the current implementation, platform configuration, migration-ledger discrepancy and verification limits. Earlier phase narratives are historical. See [`docs/AI_AGENTS.md`](docs/AI_AGENTS.md) to work with the shared **backend**, **frontend** and **reviewer** roles from OpenCode, Codex, Claude, Gemini, Copilot or another assistant.

---

## Documentation

| Document | Purpose |
|---|---|
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Current implementation, platforms and verification limits — read first |
| [`docs/AI_AGENTS.md`](docs/AI_AGENTS.md) | Portable contributor roles and tool-specific usage |
| [`docs/SDD.md`](docs/SDD.md) | Product concepts and original system design |
| [`docs/STITCH_DESIGN_INVENTORY.md`](docs/STITCH_DESIGN_INVENTORY.md) | Audit of the Stitch visual design project |
| [`docs/DESIGN_NORMALIZATION_PLAN.md`](docs/DESIGN_NORMALIZATION_PLAN.md) | Canonical design rules (resolves Stitch inconsistencies) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Application architecture, folder structure, layering |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Data model, target design and feature additions; migrations define actual SQL |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Tenant isolation, RLS, storage policy, secrets, lifecycle |
| [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md) | AI pipeline design, review-gate, explainable matching |
| [`docs/TESTING.md`](docs/TESTING.md) | Test strategy across unit/integration/RLS/AI/E2E |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Original delivery phases and deferred decisions |
| [`docs/EMAIL_INGESTION.md`](docs/EMAIL_INGESTION.md) | Job alerts by email: Gmail Apps Script → `/api/inbound/email` |
| [`AGENTS.md`](AGENTS.md) | Conduct rules for AI coding agents working in this repo |
| [`CLAUDE.md`](CLAUDE.md), [`GEMINI.md`](GEMINI.md) | Tool entry points into the shared instructions |

**Source-of-truth split**: design normalization governs visuals; engineering requirements/ADRs govern behavior, data and security. Current implementation is indexed in `docs/PROJECT_STATUS.md` and checked against source/migrations. Deployment claims require live evidence; historical phase notes do not override later features.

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
| Framework | Next.js 16.3.6 (App Router, Turbopack) |
| UI library | React 19.2.8 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Lint | ESLint |
| Testing | Vitest + React Testing Library; disposable PostgreSQL migration/RLS replay in CI |
| Runtime | Node 24.x on Vercel; Node 22 in the current quality workflow |
| Database/Auth/Storage | Shared Supabase project `upuhppsbolpdpaighzfq`, region `eu-central-2`, dedicated schema `jobpilot`. Supabase JS 2.112.3 + SSR 0.12.4. See `docs/PROJECT_STATUS.md` for live metadata and migration-history limits. |
| Row Level Security | Enabled on all 38 tables inspected in `jobpilot`; forced on newer user-data tables and career/profile tables, not every historical table. Local/CI tests use synthetic identities, not production accounts. |
| Vector search | pgvector — planned, not yet provisioned |
| i18n | Custom EN/DE/ES dictionary and locale cookie (`src/lib/i18n/`); no next-intl dependency |
| Animation | Framer Motion — not yet added |
| Deployment | Vercel (`fra1`, next to Supabase `eu-central-2`) — **live in production**: https://jobpilot-ai-lake.vercel.app |
| PWA | Installable on Android, iOS/iPadOS, Windows, macOS and ChromeOS: `src/app/manifest.ts`, icons and iOS launch screens in `public/icons/`, service worker `public/sw.js` (hashed assets cache-first, fonts stale-while-revalidate, navigations network-first with an offline page; authenticated pages, RSC and API responses are never cached). "Descargar app" banner with QR code on the Dashboard (QR → public `/install` page with one-tap install where the browser supports it and step-by-step guides for Samsung Internet, Edge, Chrome, iOS/iPadOS and macOS Safari), plus entries in Settings and the mobile menu. |

Full detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Getting Started

Clone the repo. Copy `.env.example` to `.env.local` and configure an isolated development environment, then:

```bash
npm ci
npm run dev    # http://localhost:3000 — sign in to access the workspace
npm test       # Vitest unit, component and route tests
npm run lint
npx tsc --noEmit
npm run build
npm run test:database # disposable local PostgreSQL; requires Python and PostgreSQL binaries
```

Use `.env.example` for variable names and the relevant feature docs for optional integrations. Never use the shared production project as an automated test target, run a blind database push/reset/repair, or commit credentials. PostgreSQL replay does not verify Supabase Auth/Storage HTTP or authenticated browser E2E.

---

## Contributing / Working in This Repo

Read [`AGENTS.md`](AGENTS.md), [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) and the appropriate role in [`docs/agents/`](docs/agents/) before changes. `AGENTS.md` owns the common rules; tool entry points/adapters load the same instructions rather than maintaining separate policies. See [`docs/AI_AGENTS.md`](docs/AI_AGENTS.md) for selection, handoffs and publication.
## Public showcase and creator introduction (2026-10-28)

New visitors default to English; existing locale cookies still apply. A browser entry URL
with `?lang=en`, `?lang=de` or `?lang=es` saves that preference and redirects to the
same path with the language parameter removed. Other parameters are preserved;
API and authentication callback routes retain their existing handling.

The public `/install` page includes a language switcher and describes document output
as English, German or Spanish. It does not promise every posting language.

A creator introduction appears on `/install`, `/login` and the dashboard entry `/`.
It uses the canonical Modal, is dismissible by its close button, Escape, backdrop or
Continue action, and remembers dismissal in the versioned localStorage key
`jobpilot-creator-welcome-v1`. Storage contains no account or career information.
Recovery and callback screens are excluded. Portfolio/contact links open the English
portfolio in a separate tab and require no account information.

No database, RLS, mailbox or application-submission behavior changes are involved.
