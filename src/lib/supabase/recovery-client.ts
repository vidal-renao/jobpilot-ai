import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { APP_SCHEMA } from "./schema";

/**
 * Dedicated browser client for password recovery only.
 *
 * Do NOT use @supabase/ssr here: its browser client is designed around PKCE
 * and therefore requires a code verifier to survive between the reset request
 * and the email-link callback. Mobile mail apps frequently open the callback
 * in a different browser context, which makes that verifier unavailable.
 *
 * The plain supabase-js client supports a genuine implicit recovery flow: the
 * recovery email redirects back with access/refresh tokens in the URL fragment,
 * allowing the reset page to establish a session without any PKCE verifier.
 */
export function createRecoveryClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      db: { schema: APP_SCHEMA },
      auth: {
        flowType: "implicit",
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    },
  );
}
