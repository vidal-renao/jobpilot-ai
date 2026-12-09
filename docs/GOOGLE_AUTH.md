# Google sign-in

Status 2026-10-17: released in PR #42, merge `efc3a07`.
Supabase Google provider is enabled. Google Cloud audience is **External / In
production**, verified after saving the public branding links. Vercel deployment
`dpl_qYxKBP9PDUjxXSm4at5X3ygrKxQ3` is READY with the Google flag enabled.
Production browser smoke reached Google's account chooser using the web client,
identity-only scopes and the exact JobPilot return URL. No account was selected
or consent accepted by the assistant; full login/data isolation remains pending.
GitHub remains available; owner reports successful GitHub login.

## Boundaries

Google uses the existing Supabase SSR/PKCE client and fixed `/auth/callback`.
Only `openid email profile` scopes are requested. No Gmail/Drive permission,
offline refresh access, service role, database migration or password change.
The UI uses `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`, false until configured.
All login controls share the in-flight guard; provider errors use stable text.

Different provider emails can create different Supabase users. Do not migrate
data, merge users, or change ownership to compensate. Linking a different Google
email requires a separately reviewed authenticated identity-linking flow and
explicit approval of the shared project's manual-linking setting.

## Platform configuration

- Dedicated Google Cloud project: `iconic-nation-511910-q6`, name JobPilot AI.
- Configure Google Auth Platform branding, audience and identity-only scopes.
- Web client origin: `https://jobpilot-ai-lake.vercel.app`.
- Google redirect URI: `https://<supabase-project-ref>.supabase.co/auth/v1/callback`.
- Store Google client secret only in Supabase provider configuration.
- Retain shared Supabase Site URL and other apps' redirect entries.
- JobPilot return URL: `https://jobpilot-ai-lake.vercel.app/auth/callback`.
- After provider setup, enable the public Google flag and rebuild on Vercel.
- Verify consent, callback, owned profiles and subsequent login. Unit tests do
  not prove live consent or that an account with another email preserves data.

Reference: https://supabase.com/docs/guides/auth/social-login/auth-google

Verification: 54 test files / 240 tests pass, lint and TypeScript pass, production
build passes locally. PR #42 is merged. Public page/routing changes also passed CI quality and database checks. No database changes.
Self-review only; live Google login and authenticated two-user checks are pending.
