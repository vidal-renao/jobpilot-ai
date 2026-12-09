# JobPilot AI — Master Career Profile and explainable job matching (Next.js, Supabase)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20Postgres%20%7C%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-tests-6E9F18?logo=vitest&logoColor=white)

> A multi-user workspace to manage one factual career profile, generate tailored profiles and CVs, and review AI-extracted facts before they are used.

**Resumen (ES):** SaaS multiusuario para gestionar un perfil profesional maestro, generar perfiles y CV adaptados a cada oferta y obtener una puntuación de compatibilidad explicable. Toda información extraída o generada por IA requiere revisión explícita del usuario antes de considerarse un hecho.

## The problem

Job applications repeat the same facts in many formats. Tailoring them by hand is slow, and automated tools tend to invent or inflate experience.

## The approach

- **Master Career Profile:** one source of truth per user; other documents refer to it by ID and never copy it.
- **Professional profiles:** tailored views of the same master data.
- **Review gate:** AI-extracted or AI-generated professional data needs explicit user approval. The AI does not invent facts.
- **Explainable matching:** each match score traces back to specific, factual reasons.
- **Provider-independent AI:** no feature depends on a single vendor's SDK.

## Features (as documented in the repository)

- Career profiles, private document upload and PDF text extraction.
- Versioned CVs.
- Explainable matching on selected skills.
- Job discovery and job link import.
- Application packages and portfolio synchronization.
- Job alerts by email, ingested through a dedicated endpoint (see `docs/EMAIL_INGESTION.md`).
- Opt-in notifications.
- Installable PWA on Android, iOS/iPadOS, Windows, macOS and ChromeOS. The service worker never caches authenticated pages or API responses.

Application documents are built from existing facts with deterministic templates. The repository does not claim deployed LLM generation or automatic application submission.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack) and React 19 |
| Language and styling | TypeScript (strict), Tailwind CSS 4 |
| Data | Supabase (PostgreSQL, Auth, Storage) in a dedicated schema, Row Level Security enabled |
| Testing | Vitest and React Testing Library; migration and RLS replay in a disposable PostgreSQL in CI |
| Deployment | Vercel |

## Documentation

- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md): current implementation and verification limits. Read it first.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture and folder structure.
- [`docs/SECURITY.md`](docs/SECURITY.md): tenant isolation, RLS, storage policy and secrets.
- [`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md): AI pipeline and review gate.
- [`docs/TESTING.md`](docs/TESTING.md): test strategy.

## Security and privacy

- **Row Level Security** on user-data tables; the README states that not every historical table has it forced. Check `docs/SECURITY.md` and `docs/PROJECT_STATUS.md` for the exact state.
- **Least privilege:** the service role is used only where required and is never exposed to the client.
- **Synthetic test data:** local and CI tests use synthetic identities, not real accounts.
- **Personal data:** career and document data belongs to the user. Do not commit real profiles, CVs or job-application data.
- **Compliance:** the project is designed with the Swiss data-protection framework in mind. It has not been formally assessed. `[PENDIENTE DE CONFIRMAR: evaluación formal de cumplimiento; no declarar cumplimiento sin ella]`

## Live application

The application runs as an authenticated multi-user workspace. `[PENDIENTE DE CONFIRMAR: si la URL pública puede mostrarse en el README]`

## Author

Built by **Vidal Reñao Lopelo** · [Portfolio](https://vidal-pro-portfolio.vercel.app/en) · [LinkedIn](https://www.linkedin.com/in/vidalrenao/)

## License

© VIDAL ECOSYSTEM. All rights reserved.
