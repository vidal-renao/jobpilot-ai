# Shared authentication and email-link access

## Decision (2026-09-27)

Vidal requested retaining the two existing Supabase projects and approved adding
email-link access to JobPilot without changing shared passwords. Schema/table
prefixes isolate application objects, not Supabase Auth credentials. JobPilot and
Invoice Auto use the same Auth user for the owner's email. Password resets in
either application affect that identity everywhere. This change does not claim
independent identities or application-scoped JWTs.

## Flow and boundaries

- Login defaults to a one-time email link; password login and registration remain.
- `requestEmailSignIn` uses the publishable key, implicit flow, no persisted session
  and `shouldCreateUser: false`. It never calls recovery or updates credentials.
- `/auth/confirm` clears URL credentials before initializing the cookie client,
  accepts only magic-link callbacks and validates the access token with `getUser`
  through a non-persisting client before creating the regular SSR cookie session.
  Invalid links or validation network failures do not overwrite existing cookies.
  Navigation goes to the fixed dashboard destination.
- The same user UUID owns the same existing profile/CV records. RLS, storage,
  service-role boundaries and database schema are unchanged.
- Recovery explains that changing the shared password affects other applications.
- No project-global email template, provider, redirect list or session policy is
  changed. Existing redirect allowlist includes the JobPilot production origin.

## Operational limitation

The inspected project uses Supabase's built-in email service, not custom SMTP.
Its recipient and rate restrictions make public-user email access unsuitable for
production until a dedicated SMTP service is configured. Do not claim public
onboarding works based only on an owner-account test. The existing shared email
template uses `ConfirmationURL`; replacing it globally would affect other apps.

## Verification

Unit coverage checks no implicit registration, callback validation, failed Auth
verification, password fallback and email rate-limit feedback. Proxy tests cover
the anonymous callback route. Live delivery and authenticated data access must be
confirmed by opening the actual email; mocked tests alone do not certify delivery.

## Resend Free optimization (2026-10-04)

Owner reports using Resend Free. The current official allowance is 3,000
transactional emails/month and 100/day, with three custom domains. Actual account
usage and verified domains have not yet been inspected; dashboard sign-in is
required. No paid subscription or overage setting is authorized by this work.

Implemented in the pending login change:

- A 60-second resend cooldown after a successful request or HTTP 429.
- An in-flight guard against duplicate form submission. No automatic resend when
  the countdown expires; the user must explicitly request another link.
- Password fallback remains usable during the cooldown.
- This is UI protection against accidental waste, not an abuse-control boundary:
  reloads, other tabs and direct API calls still require Supabase's server limits.

Proposed configuration, pending account/domain verification:

1. Use the existing Resend account as Supabase custom SMTP, avoiding a second
   application-level sender for the same Auth email. No Resend SDK is needed in
   JobPilot for this SMTP-only design.
2. Use a verified owned domain and an appropriately scoped sending credential.
   Store it only in Supabase SMTP settings, never in client code, this document or
   chat. Resend documents host `smtp.resend.com`, port `465`, username `resend`.
3. Review the shared project's sender, templates and rate limits before saving.
   SMTP settings affect every application using that project's Auth, not just
   tables prefixed with JobPilot. Do not change another app's branding silently.
4. Disable link tracking for authentication mail to preserve the actual sign-in
   URL. Do not send an extra welcome email on each sign-in.
5. Reuse valid sessions without a new email on each visit; do not extend session
   lifetime merely to save quota. Password fallback uses no outbound email.
6. Count all applications' Auth traffic against the account budget before adding
   digests. Proposed initial reserve: at least 30 of the 100 daily sends for Auth
   and recovery; adjust only from measured usage. This reserve is NOT enforced by
   the current implementation. In-app notifications can avoid unnecessary sends.
7. Verify actual delivery and valid/expired/reused links before release. Monitor
   usage, bounces and rejections; do not claim that a successful request proves
   inbox delivery. A future digest should be opt-in, grouped and idempotent.

Sources checked 2026-10-04:
- [Resend pricing](https://resend.com/pricing)
- [Resend SMTP with Supabase](https://resend.com/docs/send-with-supabase-smtp)
- [Supabase SMTP constraints](https://supabase.com/docs/guides/auth/auth-smtp)

Release gate remains open: domain, SMTP configuration and real delivery have not
been verified. The Free plan does not by itself verify a sender domain.
