> Verified (2026-10-17): PR #43 merged; production deployment dpl_CsnNjD2iUCF5EX5rYSgZ62FjeTid READY at 1d5ee81. New Google account without a profile sees 563 public jobs, including 43 CH/LI postings; regional filter and original Liechtenstein job page verified in browser. Migration 20261017121137 applied with service-only RPC grants. Initial public batch loaded via the verified parser and service-role ingestion RPC (no mail/notifications); the new daily cron invocation has not yet been observed. Local and CI database isolation tests passed. Coverage remains bounded; see AUTOMATIC_RADAR.md.

# JobPilot AI — Current Project Status

Snapshot: **2026-10-17**, source baseline `0f92c82` on GitHub `main`.
This is the current implementation index. The original phase descriptions in
SDD, architecture, database, testing and roadmap documents retain historical or
target-state material; they are not an up-to-date feature inventory.

## Implemented in the repository

| Area | Current behavior / source |
|---|---|
| Identity and career data | Supabase authentication, password recovery, owned Master Career Profile and Professional Profile selections. `src/app/(dashboard)/profile/`, `src/lib/domain/career-profile/`, `src/lib/domain/professional-profile/`. |
| Matching | Request-scoped, explainable skill coverage evaluated against **all** owned profiles (best one shown with its profile). Fewer than 3 listed skills → «Por verificar» (no percentage); training places, lead tracks, off-stack titles and places outside CH/FL are not compatible. «Verificar encaje» completes own alerts from pasted text. No LLM-generated hiring probability; legacy global matches are quarantined. `docs/MATCHING.md`, `src/lib/domain/matching/`. |
| Documents and CVs | Private PDF validation/text extraction, owned immutable CV snapshots and PDF export. `/profile/resumes` is canonical; `/profile/cvs` redirects. `docs/WORKSPACE_COMPLETION.md`. |
| Job discovery | Bounded employer-board radar, private email-derived jobs, server-side link import, pasted posting text (copied job pages, e.g. Indeed), manual entries, filters and deletion of eligible owned jobs. `docs/AUTOMATIC_RADAR.md`, `docs/EMAIL_INGESTION.md`, `docs/DATABASE.md` §8.1. |
| Applications | Tracker, notes, follow-ups, review inbox, job-focused CV/letter packages and PDF/DOCX download. Documents use deterministic templates and existing facts/translations, not LLM generation. Sending remains a user action: apply on the employer site, or (opt-in) send the reviewed e-mail with letter + CV from a `Mail.Send` mailbox after explicit confirmation. `docs/APPLICATION_PACKAGES.md`. |
| Portfolio sync | Session/RLS-scoped import of user-authored career facts and translations with conflict handling. `docs/PORTFOLIO_SYNC.md`. |
| Mail and notifications | Microsoft Graph connection/sync, metadata-based application-status detection and opt-in daily ntfy counts. Code/configuration exists; delivery depends on runtime credentials, consent and preferences. `docs/EMAIL_INGESTION.md`, `docs/SECURITY.md` §5. |
| UI | Responsive dashboard, custom EN/DE/ES dictionary in `src/lib/i18n/`, shared design tokens and installable PWA with public `/install`. `next-intl` and Framer Motion are not installed. |

## Stack and structure

`package.json` / `package-lock.json` define the actual versions: Next.js 16.4.2,
React 19.2.8, strict TypeScript, Tailwind CSS 4, Supabase JS/SSR, Zod,
React-PDF, DOCX, unpdf and Vitest/React Testing Library. Vercel uses Node 24.x;
the checked-in quality workflow currently runs Node 24 and PostgreSQL 17.

- `src/app/`: routes, thin Server Actions, API boundary code.
- `src/components/{ui,sections,features}/`: presentation and feature interactions.
- `src/lib/domain/`: domain behavior; `src/lib/validations/`: boundary schemas.
- `src/lib/supabase/`: client constructors; only `admin.ts` constructs an admin client.
- `src/lib/integrations/`, `src/lib/security/`: Graph and token protection.
- `supabase/migrations/`: historical baseline plus forward schema changes.
- `supabase/tests/`, `scripts/verify_database.py`: disposable PostgreSQL replay.

## What this snapshot does not establish

- An LLM provider adapter or complete AI career-fact extraction/approval UI is
  not implemented by the PDF text extractor. `docs/AI_ARCHITECTURE.md` includes
  target design, including a provider interface not yet present in source.
- pgvector/semantic matching, malware scanning, automated retention/purge and
  launch-readiness/compliance certification are not established here.
- The presence of code, a passing SQL replay or HTTP 200 does not prove
  authenticated two-user browser E2E, live mailbox consent or notification delivery.
- Some historical `jobpilot` tables enable but do not force RLS. Do not describe
  the entire schema as force-RLS; new user-data tables must enable and force it.

## Platforms and synchronization

| Platform | Verified configuration |
|---|---|
| GitHub | Private `vidal-renao/jobpilot-ai`; production branch `main`. |
| Vercel | Project `jobpilot-ai`, team `vidal-renaos-projects`, GitHub integration tracks `main`, production https://jobpilot-ai-lake.vercel.app. Daily cron `/api/cron/jobs` at 05:00 UTC. |
| Supabase | Shared project `upuhppsbolpdpaighzfq`, `eu-central-2`; JobPilot objects in `jobpilot`. The read-only metadata inspection found 38 tables, all RLS-enabled, with force-RLS varying by table. |

Supabase migration **ledger discrepancy**, observed 2026-10-17:

- Local `20261014180000_link_import.sql` corresponds to remote ledger entry
  `20261014161354_link_import`. The RPC exists remotely; its inspected definition
  implements the same import behavior, but the version IDs differ.
- `20261014200000_mail_status_and_push.sql` and
  `20261014210000_delete_user_job.sql` have no corresponding recent entries in the
  consulted remote ledger. The mail-events table/owner policy, notification/status
  columns and delete RPC exist remotely. The inspected RPCs restrict execution
  to authenticated users, deny anonymous execution and derive ownership from auth.
- Object presence is not an exact full-schema or migration-history equivalence
  proof. Preserve local history and investigate this discrepancy in a dedicated
  reconciliation task; never replay already-present changes or rewrite the shared
  ledger blindly. See `docs/DATABASE_RECONCILIATION.md`.

Contributor documentation and agent definitions are versioned in GitHub; Vercel
deploys the app from that commit. Supabase does not load contributor agents and
needs no schema migration for these files. Credentials belong in local/platform
stores, not this repository. Check the Git SHA, CI and actual deployment status
when reporting a release; platform configuration is not deployment evidence.

## Verification commands

```sh
npm ci
npm run lint
npm test
npx tsc --noEmit
npm run build
npm run test:database
```

The database command requires Python 3 plus `initdb`, `pg_ctl`, `psql` on PATH.
It creates its own loopback-only cluster and synthetic fixtures; it must never
target the shared Supabase project. The runner executes an explicit SQL-test list including `link_import`,
`mail_status`, `delete_user_job` and `enrich_user_job`, now using guarded synthetic local fixtures. CI definition: `.github/workflows/quality.yml`.

For documentation/agent-only work, validate references and native adapter loading;
do not add tests that merely repeat the Markdown text. Report commands actually
executed and distinguish local, CI, production and browser evidence.

### Contributor-agent update verification (2026-10-17)

- `npm test`: 48 files, 202 tests passed.
- `npm run lint`: no errors; two existing unused `LanguageSwitcher` import
  warnings in password-recovery pages.
- `npm run build` and `npx tsc --noEmit`: passed locally.
- `npm run test:database`: historical catalog comparison, forward replay and
  the runner's listed suites passed in a disposable local PostgreSQL cluster.
- OpenCode 1.19.3 `debug agent backend`, `frontend`, `reviewer`: all three
  definitions loaded; reviewer denies edits/delegation and asks before shell use.
- Claude/Gemini/Copilot adapters are instruction entry points; no live invocation
  of those hosts is claimed by the OpenCode loading check.

### Stabilization update (2026-10-17)

The ledger discrepancies described above are historical evidence. Forward migration
`20261017100712_reconcile_october_jobpilot_contracts` was applied and re-inspected:
import/delete RPC source agrees with the canonical files after line-ending
normalization; anonymous execution remains denied and mail-event RLS is forced.
Historical ledger entries were not rewritten. No blind db push is supported on
this shared project. See `STABILIZATION_2026-10-17.md` for scope and remaining limits.

Pending auth branch was integrated with current proxy session validation and
public install/offline routes retained. GitHub remains feature-gated until provider
activation and a real login are verified. SMTP-dependent email access remains off.

### Social access follow-up (2026-10-17)

GitHub provider and the exact JobPilot callback allowlist were verified enabled.
Production deployment `dpl_99kfza94B5FsQGYbTVMionNWzWt3` (commit `acfbce7`) enabled
the GitHub flag; the browser reached GitHub consent with the JobPilot return URL.
The owner subsequently reported successful login; UUID/data continuity was not
independently inspected. Google sign-in is now being prepared locally, gated off
pending Google Auth Platform and Supabase setup; see `GOOGLE_AUTH.md`.

### Google and public information release (2026-10-17)

PR #42 merged as `efc3a07`. Google Cloud External / In production, Supabase
Google enabled, and Vercel Google feature flag enabled were verified. Production
browser reaches Google account selection; no completed Google login or two-user
isolation check is claimed. Public `/about`, `/privacy`, `/terms` pages and login
links are deployed. Owner approved manual handling of deletion requests within
30 days; this does not implement automatic purge or establish backup retention.
See GOOGLE_AUTH.md and PRIVACY_OPERATIONS.md for verification boundaries.

## Candidate journey and reply inbox — implementation 2026-10-30
Added /welcome, four-step home navigation, focused tracker links, clearer analysis metrics, canonical display deduplication, package identity validation/correction and safer CV-grounded letter wording. Added /responses for linked Outlook/Hotmail reply text with explicit opt-in, account/type filters and original-mail links. Sync uses the existing daily job and a five-minute visible-screen refresh, not real-time push. Transactional mail-event recording prevents duplicate notes and old-message state regression.
Validation and deployment are still in progress at this source checkpoint. Do not infer a production rollout or claim exhaustive end-to-end coverage from this entry. See the pull request and live verification record for final evidence.

Database evidence: the additive candidate_mail_responses migration was applied through the Supabase migration tool at version 20261030215437. The repository filename follows that observed ledger version. Live metadata confirms the seven new columns and restricted RPC execute ACLs; the disposable PostgreSQL 17 replay and candidate response isolation test passed in CI run 41134042760. Application rollout is still pending the complete quality gate.

Authenticated production validation (PR #66): both Hotmail and Outlook supplied readable reply text and original-mail links. A real Hirex acknowledgement names the exact tracked role. Live validation also exposed generic Swiss-token/TLD legacy mislinks; PR #67 adds conservative identity regression checks, provisional-history flags and explicit owner review. Its review_mail_event_links migration passed disposable PostgreSQL tests and was applied as ledger version 20261030221745; source filename follows that observed version. No historical mail or application was deleted, and no employer mail was sent.
