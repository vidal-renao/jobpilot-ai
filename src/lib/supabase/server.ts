import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

import { APP_SCHEMA } from "./schema";
import { resilientSupabaseFetch } from "./resilient-fetch";

/**
 * Server-side Supabase client for Server Components, Server Actions, and
 * Route Handlers. Uses the publishable (anon) key and the caller's session
 * cookies — always subject to RLS. One instance per request: React `cache`
 * memoizes it within a single server render (never across requests), so the
 * layout, page and domain functions share it (see docs/ARCHITECTURE.md §3).
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      db: { schema: APP_SCHEMA },
      global: { fetch: resilientSupabaseFetch },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component, which can't write cookies.
            // Safe to ignore because src/proxy.ts refreshes the session on
            // every request.
          }
        },
      },
    },
  );
});
