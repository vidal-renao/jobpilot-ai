# Google sign-in

Status 2026-10-17: local implementation prepared; Google provider activation,
production publication and real Google login are pending. GitHub is enabled in
production and the owner reports successful login.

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
- Google redirect URI: `https://upuhppsbolpdpaighzfq.supabase.co/auth/v1/callback`.
- Store Google client secret only in Supabase provider configuration.
- Retain shared Supabase Site URL and other apps' redirect entries.
- JobPilot return URL: `https://jobpilot-ai-lake.vercel.app/auth/callback`.
- After provider setup, enable the public Google flag and rebuild on Vercel.
- Verify consent, callback, owned profiles and subsequent login. Unit tests do
  not prove live consent or that an account with another email preserves data.

Reference: https://supabase.com/docs/guides/auth/social-login/auth-google
