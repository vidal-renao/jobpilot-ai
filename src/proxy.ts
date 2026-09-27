import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Proxy (the renamed, current replacement for the deprecated
 * middleware.ts convention — see docs/ARCHITECTURE.md §5/§9). Refreshes the
 * Supabase Auth session cookie on every non-static request.
 */
export async function proxy(request: NextRequest) {
  // The scheduled endpoint authenticates its own CRON_SECRET; no browser session required.
  if (request.nextUrl.pathname === "/api/cron/jobs") return NextResponse.next();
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
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
