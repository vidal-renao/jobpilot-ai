# Deployment evidence — 2026-09-26

- GitHub PR: https://github.com/vidal-renao/jobpilot-ai/pull/7
- Release source commit: `8d6624dbafaf47bc45d20e83abd99d9720eaf8a0`.
- GitHub workflow: https://github.com/vidal-renao/jobpilot-ai/actions/runs/36230766874 — `database` and `quality` both passed. The database job used PostgreSQL 17, matching production's major version.
- Local validation: lint, 45 unit tests in 14 files, TypeScript, production build and zero npm audit findings. Catalog replay matches all nine categories; the 69 historical RLS assertions pass before and after the forward migration, along with the new two-user workflow checks.
- Supabase applied `20260926084805_multiuser_isolation` successfully. The new filename follows the version assigned by the remote migration ledger; the SQL content is unchanged from the tested migration. All 14 recovered historical migrations were left untouched remotely.
- Post-migration read-only verification: 68 legacy match rows remain; anonymous and authenticated SELECT privileges are absent. Browser roles cannot update document validation status or AI provider provenance, and cannot select raw ingestion metadata. Five restrictive document-storage boundary policies exist.
- Vercel deployment `dpl_DXrs9qZP4QjgsYdSLZJXwWaX5g5k` built successfully and was promoted after the migration: https://jobpilot-gvvy4c1gr-vidal-renaos-projects.vercel.app .
- Deployment used a clean `git archive` of the release commit. The initial CLI attempt stopped before upload because Windows denied enumeration of a local disposable database directory; no test database was uploaded. `.vercelignore` excludes those directories for future runs.
- Production server-only document credential was configured with the user's explicit authorization. Its value was never printed or committed.

Limits: no authenticated two-account browser E2E or real CV upload is claimed. No production test users, synthetic applications, documents, AI facts, emails or notifications were created.
