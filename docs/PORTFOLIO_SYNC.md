# Portfolio → Master Career Profile sync

The user's portfolio (vidal-pro-portfolio) is the author-written, multilingual source of the career profile.
JobPilot pulls it automatically and keeps the Master Career Profile and its DE/EN versions in step.

```mermaid
flowchart LR
  P["Portfolio<br/>GET /api/career-profile<br/>(schema v1, ES/DE/EN, ETag)"] -->|"https, no redirects, 10 s, 1 MB"| S["syncPortfolio()<br/>session user"]
  S --> PL["buildSyncPlan() — pure<br/>adopt · insert · rewrite · conflict"]
  PL -->|"one transaction"| R["apply_portfolio_sync(plan)<br/>SECURITY INVOKER → RLS"]
  R --> M[("master_* rows<br/>source = portfolio_sync")]
  R --> T[("master_translations<br/>de / en (+ es profile fields)")]
  R --> PP[("pp_* selections<br/>mapped profiles")]
```

## When it runs

- **On app open** (`PortfolioAutoSync` in the dashboard layout): at most every 30 min; a `304`/same content hash costs one request.
- **«Sincronizar con portfolio»** in Experience, Education, Certifications, Skills and Languages, and **«Sincronizar ahora»** in *Fuentes del perfil* (forced, re-checks every row).
- No cron and no service role: a background job writing user master data would be a new service-role path (SECURITY.md §5) and needs explicit owner sign-off.

## Rules (the "never invent, never overwrite the user" contract)

| Case | Behaviour |
|---|---|
| New portfolio item | Inserted with `source='portfolio_sync'`, added to the mapped professional profile(s) in portfolio order. |
| Row still equal to what the last sync wrote (`external_hash`) | Rewritten when the portfolio changed. |
| First sync, existing unkeyed row (matched by company + first year, acronym/title, name) | Adopted; rewritten only if never edited since its import (`created_at = updated_at`). |
| Row edited by the user in the app | Kept as is, reported as a conflict. |
| Synced row deleted by the user in the app | Never re-added (`dismissed`). |
| Item removed from the portfolio | Kept, reported under "removed" for the user to decide. |
| Skills | Added (knowledge rows `Área: A · B · C`), never rewritten. A skill the sync created that a variant no longer lists (renamed or removed in the portfolio, e.g. «Entra ID e Intune (laboratorio propio)» → «Azure AD / Entra ID e Intune») is switched off (`include=false`) in that mapped profile and reported under «removed» (2026-10-28). Skills the user added by hand are never touched. |
| Translations | `portfolio_sync` translations are refreshed; manual (`user_entered`) translations are never overwritten. |
| Availability and commitment | `availability` («Sofort verfügbar · Gesucht: …») and the `commitment` line go verbatim into the profile translations and appear on the CV exactly as on the printed portfolio CV. `workPreferences` flags overwrite `master_personal_info` (seeks permanent, on-call, travel, flexible hours, relocation); the daily language stays the in-app choice. The portfolio is the single place where the user states them (2026-10-25). |
| Professional profiles | Variant `fullstack`/`systems` mapped by key → target role → name keywords; never created. `include=false` choices are preserved. |

Values are copied verbatim; the only parsing is deterministic splitting of `detail` strings on ` · `
(education: institution + description; certifications: organisation + year label) and CEFR extraction for languages.
Portfolio data is the user's own writing, so it does not pass through `ai_suggestions` (AI_ARCHITECTURE.md §2 covers AI output only).

## Data

- `portfolio_links` (1 per user): URL, content hash, last check/sync, last error, last report. RLS owner-only.
- `master_translations` (user, table, record, locale → fields jsonb, source). RLS owner-only.
- `external_key` / `external_hash` on `master_work_experiences`, `master_education`, `master_certifications`, `master_languages`, `professional_profiles`; `master_personal_info.photo_url` (filled once from the portfolio photo).
- Tests: `src/lib/domain/portfolio/plan.test.ts`, `supabase/tests/portfolio_sync.test.sql`.
