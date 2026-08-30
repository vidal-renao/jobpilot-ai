import { createBrowserClient } from "@supabase/ssr";

import { APP_SCHEMA } from "./schema";

/**
 * Dedicated browser client for password-recovery email links.
 *
 * The main application keeps the SSR/PKCE flow. Recovery links intentionally
 * use the implicit flow so they remain usable when a mail app opens the link
 * in a browser context that does not share the original PKCE verifier.
 */
export function createRecoveryClient() {
  return createBrowserClient(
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
