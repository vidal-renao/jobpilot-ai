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

## Release evidence

- PR #41 merged; original auth PR #16 is also marked merged. Application release
  `61f126cabfaacd8f282edf99b9082ea66b031134` reached Vercel READY. The original
  local checkout is now on main at that release; the former auth branch is retained.
- 54 files / 235 tests, lint, TypeScript and build passed. PR CI quality/database
  passed. Production CI is checked separately after publication.
- Forward migration ledger version: `20261017100712`, same filename locally.
  Live function source, anonymous denial and forced mail-event RLS rechecked.
- The first preview returned 500 because preview public configuration was absent.
  Three public RLS-bound Supabase variables were added only for the stabilization
  branch. Rebuilt preview returned 200; login translation and anonymous settings
  redirect were checked in the browser. No privileged preview credentials copied.
- Production login rendered; an OAuth callback without a code redirected to the
  safe error page. No real-user credentials or mail content were used in tests.
- GitHub OAuth creation is held at GitHub's Confirm access gate. Owner authorized
  transfer to Supabase, but the browser has not completed reauthentication. No
  secret was extracted, saved or transferred; provider/feature flag remain off.
- Token-encryption and inbound-secret rotation remain unverified. Rotating the
  encryption key without migrating existing ciphertext would break mailbox access;
  changing the inbound key requires coordinating the forwarding sender.
- Remaining scale limits: mail batch 20, notifications 200 without pagination;
  mail-event/note/status writes are not one transaction. These require follow-up
  before broader rollout. This release is stabilization, not enterprise certification.
