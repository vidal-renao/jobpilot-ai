import { NextResponse, type NextRequest } from "next/server";

import { supportedLocales, type Locale } from "@/lib/i18n/core";

import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Proxy (the renamed, current replacement for the deprecated
 * middleware.ts convention — see docs/ARCHITECTURE.md §5/§9). Refreshes the
 * Supabase Auth session cookie on every non-static request.
 */
const MACHINE_ENDPOINTS = new Set(["/api/cron/jobs", "/api/inbound/email"]);

export async function proxy(request: NextRequest) {
  // Machine endpoints authenticate their own shared secret; no browser session required.
  if (MACHINE_ENDPOINTS.has(request.nextUrl.pathname)) return NextResponse.next();
  // Explicit language links update only the locale cookie, then follow the normal auth flow.
  const locale = request.nextUrl.searchParams.get("lang");
  if (locale && supportedLocales.includes(locale as Locale) && !request.nextUrl.pathname.startsWith("/api/") && !request.nextUrl.pathname.startsWith("/auth/")) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url);
    response.cookies.set("jobpilot-locale", locale, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 31536000 });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico
     * - common static image extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
