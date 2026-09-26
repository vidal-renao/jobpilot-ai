> Follow-up: [Multiuser release](MULTIUSER_RELEASE.md) addresses the global matching, document permission and AI provenance blockers identified below. This document retains the earlier baseline findings.

# Database reconciliation - 26 September 2026

## Delivered locally

Base commit: `9973d457d202fdd6e56896c6787cce1962e23f55`.
The audit PDF is a list of findings to verify, not deployment authorization.
This change restores the SQL actually recorded as applied to JobPilot, creates
an offline replay, and verifies the resulting database against a read-only
capture of the live catalog. No remote migration or configuration was changed.

- Recovered 5 missing historical migrations: schema creation/lockdown, pharma
  tables/indexes and the later read-model/index/policy migration.
- Corrected 5 file versions to the versions in the applied migration ledger.
- Restored document triggers, defaults and column-level grants from applied SQL.
- Kept all 14 historical statements faithful to the ledger, including creation
  and subsequent removal of the read-model functions. These are NOT new fixes
  to deploy. Prior files remain in Git history; `file-map.json` maps old names.
- Excluded `public.pharma_jobs_feed`, which belongs outside JobPilot's schema.
- Fixed an invalid RAISE placeholder in the old RLS test and removed its temporary
  foreign-key drops. Tests now create synthetic auth/profile fixtures locally.

## Reproduce

Install Python 3 and PostgreSQL server/client binaries (`initdb`, `pg_ctl`, `psql`)
on PATH, then run `npm run test:database` (or `python scripts/verify_database.py`).
On Windows, the process must have permission to launch PostgreSQL's restricted
child process. The runner never accepts a database URL, strips inherited `PG*`
connection options, creates its own cluster, binds only 127.0.0.1 on an available
port, runs with synthetic data and stops its server in `finally`.
Logs and the actual catalog remain in ignored `.local-db/replay-*` directories.
No existing local cluster is reset or deleted.

The runner applies the actual `supabase/migrations` files and checks their names
and exact contents against `supabase/reconciliation/applied-history.json` before
comparing 9 catalog categories: tables/RLS, columns/defaults/nullability,
constraints, policies (including JobPilot Storage policies), indexes, triggers,
functions, table grants and column grants. The capture contains metadata, not
candidate rows, document contents, credentials or mailbox messages.

Verified locally on PostgreSQL 18.4 against a PostgreSQL 17 live snapshot:
28 tables, 282 columns, 113 constraints, 77 policies (73 JobPilot + 4 Storage),
76 indexes, 16 triggers, 2 functions, 135 table-grant and 1160 column-grant entries.
PostgreSQL 18 adds NOT NULL entries to `pg_constraint`; the query excludes only
those duplicate entries and compares nullability through the columns category.
All other values, including SQL definitions, are compared exactly.

The 69 Phase 2C assertions pass with foreign keys intact. Additional tests verify
document path defaults, owner soft-delete, cross-user read/update/insert denial
and rejection of writes to system-controlled columns. They also characterize
the known current grants on matches and source_registry; those checks are NOT
claims that the known insecure matching policy is acceptable.

Application checks: lint, 35 Vitest tests, TypeScript and production build pass
locally on the unchanged application source. No new deployment was created.

## Limits and deployment boundary

This is a schema/SQL-policy test with minimal `auth`/`storage` stand-ins, NOT the
full Supabase stack. JWT validation, Auth APIs, Storage HTTP, signed URLs and
authenticated browser journeys remain unverified. The new CI job uses the
official PostgreSQL 17 container; its first remote execution is pending.
Schema/function ACLs, default privileges, extensions and platform-wide settings
are outside the 9-category comparison. No claim of full platform equivalence.

Do NOT run `supabase db push`, `migration repair` or a reset against the shared
project as a consequence of this reconstruction. Other applications' ledger
entries are intentionally absent from this repository. No ledger rewrite is
needed in production for these recovered files, which are already applied.
Any eventual deployment needs a separately reviewed, JobPilot-scoped forward
migration and explicit authorization.

For a future schema change, preserve these historical files. Add a forward
migration, extend the offline runner to apply it after the baseline, and update
the affected contract tests/expected catalog deliberately. Do not silently
replace the live snapshot to make a failing diff green.

## Remaining blockers (not fixed by this delivery)

1. Global `job_matches` has anonymous read access and no user/profile ownership.
2. Document application writes conflict with intentionally restricted DB columns.
   A trusted processing contract is needed; do not relax client grants.
3. AI provenance/review consistency and cross-owner references require hardening.
4. Application dates and expired-job history need corrections.
5. Dependency audit reports 3 vulnerable packages (1 critical, 2 high).
6. Mailbox ingestion, opt-in notifications and authenticated two-user E2E remain
   separate work; no external sending or scheduling was enabled.

The main/production difference is historical SQL/documentation; the PDF reports
identical `src` and lockfile. Do not describe the review gate as a deployed UI:
the database table exists, while the complete review workflow does not.
