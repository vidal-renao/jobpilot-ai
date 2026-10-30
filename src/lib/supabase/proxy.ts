import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { resilientSupabaseFetch } from "./resilient-fetch";
import { APP_SCHEMA } from "./schema";

/** Routes reachable without an authenticated session. */
const PUBLIC_PATHS = [
  "/about",
  "/welcome",
  "/privacy",
  "/terms",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/api/auth/recover",
  "/offline",
  "/install",
  "/auth/confirm",
  "/auth/callback",
  "/auth/error",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      db: { schema: APP_SCHEMA },
      global: {fetch:resilientSupabaseFetch},
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => supabaseResponse.headers.set(key, value));
        },
      },
    },
  );

  // getClaims refreshes an expired session (writing the new cookies) and verifies the
  // ES256 JWT locally — no Auth-server round trip on every navigation.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);
  const pathname = request.nextUrl.pathname;
  const isPublicPath = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (!isAuthenticated && !isPublicPath) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/welcome" : "/login";
    const redirect=NextResponse.redirect(url);
    for(const cookie of supabaseResponse.cookies.getAll())redirect.cookies.set(cookie);
    redirect.headers.set("Cache-Control","private, no-store");
    return redirect;
  }

  // Keep login reachable even when a stale session disagrees with a later auth check.
  // Redirecting it back to the dashboard can create a login/dashboard loop.
  return supabaseResponse;
}
