import { createBrowserClient } from "@supabase/ssr";

import { APP_SCHEMA } from "./schema";

/**
 * Browser-only Supabase client. Uses the publishable (anon) key — always
 * subject to RLS, safe to expose. Never import this into server-only code
 * paths that need elevated access; see server.ts for the server-side client.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { db: { schema: APP_SCHEMA } },
  );
}
