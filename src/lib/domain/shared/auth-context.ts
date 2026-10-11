import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DomainError } from "@/lib/domain/shared/errors";

export interface SessionUser { id: string; email: string | null }

/**
 * The signed-in user from the session JWT, verified locally against the project's
 * asymmetric signing key (ES256, JWKS cached in memory) — no Auth-server round trip.
 * Memoized per request, so a page and every domain function it calls verify once.
 * PostgREST verifies the same JWT again and RLS applies to every query.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || typeof sub !== "string" || !sub) return null;
  return { id: sub, email: typeof data.claims.email === "string" ? data.claims.email : null };
});

/**
 * Re-derives the authenticated user id from the session server-side — never
 * trust a client-supplied user_id (docs/SECURITY.md §4). Every domain
 * function that touches a user-owned table calls this first.
 */
export async function requireUserId(): Promise<string> {
  const user = await getSessionUser();
  if (!user) {
    throw new DomainError("You must be signed in to do this.", "unauthenticated");
  }
  return user.id;
}

/**
 * Ensures `jobpilot.profiles` has a row for the current user. Application
 * code creates this row on first authenticated request — deliberately not a
 * database trigger on the shared `auth.users` table (docs/DATABASE.md §3).
 */
export async function ensureProfileRow(userId: string, email?: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, email: email ?? undefined }, { onConflict: "id", ignoreDuplicates: true });
  if (error) {
    throw new DomainError(`Could not initialize profile: ${error.message}`);
  }
}
