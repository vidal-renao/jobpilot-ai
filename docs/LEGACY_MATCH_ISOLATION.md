# Legacy match isolation - 2026-10-04

## Problem and scope

Live migration `20260928100713_repair_jobpilot_access_and_isolate_pay_definers` restored SELECT for anon/authenticated and added `job_matches_read_visible_jobs`. Consequently 68 historical global evaluations were readable when their vacancy was visible. These evaluations have no user/profile owner. Current application matching uses owned profiles and does not query this table; no live function or dependent view referencing it was found.

The correction changes **only `jobpilot.job_matches`**. It preserves rows and service_role permissions. No Auth, Storage, public schema or other application's object is modified. The unrelated passwordless PR #16 remains separate.

## Applied correction

Migration `20261004200213_quarantine_legacy_job_matches.sql` was applied to the shared Supabase project on 2026-10-04. Its filename matches the recorded live migration version.

- Revoke table and independent column privileges from PUBLIC, anon and authenticated.
- Remove the two known historical read policies.
- Add a restrictive deny policy for both client roles, protecting against an accidental subsequent GRANT and permissive policy.
- Keep administrative audit access; never expose service_role in a client.

This defense cannot protect against a future migration that deliberately drops the restrictive policy, disables RLS or exposes privileged code. Review subsequent migrations and verify the live contract.

## Verification

The disposable PostgreSQL replay passed all existing suites plus `legacy_matches.test.sql`. A local-only fixture reproduces the live drift, service grants and an adversarial PUBLIC column grant before applying the correction. The test verifies denied client grants, two synthetic user identities, denial after a broad re-grant, blocked writes, public vacancy visibility and retained service access. No fixtures were executed on production.

Live READ ONLY checks after migration:

| Check | Result |
|---|---|
| anon table/column SELECT privilege | false / false |
| authenticated table/column SELECT privilege | false / false |
| Actual SELECT under each client role | insufficient_privilege, as expected |
| Public vacancies under each client role | 720 visible |
| Legacy rows retained | 68 |
| Total jobs retained | 763 |
| service_role SELECT | true |
| Non-target policies fingerprint | unchanged: `227838623b26ad74c1e0086ee22cfe70` |
| Non-target relation ACL/RLS fingerprint | unchanged: `806a853a92a253cd696c56cb5e84e82a` |

Fingerprints compare catalog metadata, not application behavior; they exclude the target table, system schemas and migration metadata. The row counts do not replace per-row integrity checks; the migration contains no data writes. This verifies the specific PostgreSQL boundary, not full Auth/Storage HTTP or browser E2E.

## Reconciliation and remaining work

The existing baseline represents the captured September 26 state. Do not rewrite old migrations or import unrelated shared-project changes into JobPilot. This forward migration reconciles the legacy-match boundary only; DB-01's wider live/replay drift review remains open. For example, the later shared migration consolidated the jobs visibility policies, which this correction intentionally leaves untouched.

Rollback must not re-expose global evaluations. If a consumer fails, correct its use of owned-profile matching; retain quarantine. No destructive reverse migration is provided. Other production blockers (email delivery, E2E and enterprise readiness) remain open.

Reference: [Supabase grants and RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Security advisors also report unrelated shared-project warnings; this change does not modify those applications or Auth settings.
