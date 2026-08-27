import { createClient } from "@/lib/supabase/server";
import { DomainError } from "@/lib/domain/shared/errors";

/**
 * Re-derives the authenticated user id from the session server-side — never
 * trust a client-supplied user_id (docs/SECURITY.md §4). Every domain
 * function that touches a user-owned table calls this first.
 */
export async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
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
