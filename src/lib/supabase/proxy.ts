import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { APP_SCHEMA } from "./schema";

/**
 * Refreshes the Supabase Auth session on every matched request and keeps the
 * browser/server cookies in sync. Called from src/proxy.ts (Next.js 16's
 * proxy convention, formerly "middleware"). See docs/ARCHITECTURE.md §3.
 *
 * No route-protection redirect is implemented yet — there are no auth
 * routes/screens in the app yet (Phase 1B is infra-only; Stitch screens are
 * out of scope until a later phase). Add the redirect-to-login check here
 * once login/signup routes exist.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // With Fluid compute, never put this client in a module-level variable —
  // always create a new one per request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      db: { schema: APP_SCHEMA },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims() — this
  // refreshes the Auth token. Never use getSession() here; it isn't
  // guaranteed to revalidate the token. getClaims() validates the JWT
  // signature against the project's published keys on every call.
  await supabase.auth.getClaims();

  // IMPORTANT: return supabaseResponse as-is (or copy its cookies onto any
  // replacement response) — otherwise browser and server session state can
  // fall out of sync.
  return supabaseResponse;
}
