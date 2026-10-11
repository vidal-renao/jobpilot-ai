import { NextResponse, type NextRequest } from "next/server";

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
