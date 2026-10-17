# Stabilization — 17 October 2026

Base: `2ae68b4084de9b81f3fe20d8e99177490a8ff4dd`.
Owner requested updating local, GitHub, Supabase and Vercel after the audit.
This document records implementation; release evidence is added after verification.

## Reliability

- A failed refresh-token write stops mail processing. Lease and cursor-write errors
  are reported, not mistaken for successful synchronization.
- Alert or status-processing failures retain the batch cursor for idempotent retry.
  Malformed entries already rejected inside the ingestion RPC remain skippable.
- Notification count errors do not consume the notification window; checkpoint
  failures surface. Delivery remains at-least-once: a successful external send
  followed by a failed checkpoint can still produce a duplicate on retry.
- Cron reports partial component failures as HTTP 503. Missing optional Microsoft
  configuration remains an explicit skipped result, not a fabricated success.

## Database reconciliation

Do not repair or rewrite the shared migration ledger. Historical files stay intact.
The new `reconcile_october_jobpilot_contracts` forward migration establishes the
canonical import, mail-status and deletion contracts in `jobpilot` only. It is
idempotent for the inspected existing objects and does not delete candidate data.
It supersedes the earlier local/remote link-import version mismatch and the two
contracts whose objects existed without matching ledger rows.

Read-only inspection found the remote import RPC contained doubled backslashes
in URL/date regular expressions. Canonical source uses single backslashes with
standard PostgreSQL strings. The reconciliation restores the tested definition.
The delete RPC differed only in line endings. Mail columns, constraints, indexes
and ownership policy were inspected before preparing the forward migration.

`link_import`, `mail_status` and `delete_user_job` tests now have synthetic local
fixtures, a local-runner guard, and are included in the aggregate replay. Their
previous dependency on production rows is removed. No test targets shared Auth.

## Dependencies and limits

Dependencies updated within existing major ranges and direct versions pinned.
Next.js and its ESLint configuration are aligned; Node CI follows production 24.
Production dependency audit is clean on 17 October. The development-only braces
advisory remains through Next's ESLint glob dependency; no patched compatible
braces release was available. Do not use the suggested Next 14 downgrade.

Still requires separate evidence: authenticated two-user browser flows, GitHub
provider activation, secret-rotation completion and live mail/push delivery.
Tests and a READY deployment alone do not establish those outcomes.
