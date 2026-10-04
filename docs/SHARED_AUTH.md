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
