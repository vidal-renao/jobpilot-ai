# Automatic profile radar

The active owned professional profile now controls role compatibility and selected-skill coverage. A score is explainable skill overlap, not hiring probability, language suitability or legal/work-location eligibility. Original candidate facts and employer ad text are never machine-translated or augmented.

The daily Vercel cron runs `/api/cron/jobs` at 05:00 UTC using server-only `CRON_SECRET`. A database lease prevents duplicate runs within four hours. Public Greenhouse employer boards currently connected: Canonical, Grafana Labs and GitLab. This is a bounded source catalogue, not coverage of all Swiss or European vacancies. The UI names the source and shows the last collection.

Each source item must have a valid employer job ID and an allowlisted HTTPS detail URL. The worker checks HTTP 200 and the exact job title in the page heading; redirects, generic careers pages and unsuccessful checks are excluded. Requests and response sizes are bounded. Only evidence refreshed within 48 hours appears in the radar. Existing application history is preserved. Source publication dates are not inferred from update dates.

The worker sends no candidate information and does not submit applications. Only `service_role` can claim ingestion or write verification evidence. New authenticated RPCs create/update owned profiles transactionally, preserving the previous default on failure and selecting only owned career skills on creation.

EN/DE/ES interface translations use an HTTP-only locale cookie; SVG flags work without OS emoji support. Data entered by users retains its original language. The footer links to Vidal's verified portfolio copyright.

## Verification

- 65 Vitest tests, lint, TypeScript and production build passed locally.
- Offline PostgreSQL replay, existing RLS suites and new ingestion/profile transaction tests passed.
- Live migration: `20260927115625_automatic_job_radar`.
- Final deployment, live collection and authenticated browser evidence are recorded in the task; do not infer completion from this file alone.

Source documentation: https://docs.greenhouse.io/job-board.html
