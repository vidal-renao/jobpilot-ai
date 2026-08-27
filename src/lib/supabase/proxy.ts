import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { APP_SCHEMA } from "./schema";

/** Routes reachable without an authenticated session. Everything else under
 * the (dashboard) route group requires sign-in (Phase 2C — Master Career
 * Profile CRUD needs a real `auth.uid()`, see docs/ROADMAP.md Phase 2C §8). */
const PUBLIC_PATHS = ["/login"];

/**
 * Refreshes the Supabase Auth session on every matched request and keeps the
 * browser/server cookies in sync. Called from src/proxy.ts (Next.js 16's
 * proxy convention, formerly "middleware"). See docs/ARCHITECTURE.md §3.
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
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims);
  const pathname = request.nextUrl.pathname;
  const isPublicPath = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (!isAuthenticated && !isPublicPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // IMPORTANT: return supabaseResponse as-is (or copy its cookies onto any
  // replacement response) — otherwise browser and server session state can
  // fall out of sync.
  return supabaseResponse;
}
