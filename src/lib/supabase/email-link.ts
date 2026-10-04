import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./client";

/** Request a one-use link without changing passwords or creating shared users.
 * Implicit links also work when email opens in a different browser than the request.
 * Only the normal SSR browser client persists the verified callback session.
 */
function createEphemeralAuthClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

export async function requestEmailSignIn(email: string, origin: string) {
  const client = createEphemeralAuthClient();
  return client.auth.signInWithOtp({
    email: email.trim(),
    options: { shouldCreateUser: false, emailRedirectTo: new URL("/auth/confirm", origin).href },
  });
}

export async function completeEmailSignIn(fragment: string) {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (params.has("error") || params.has("error_code") || params.get("type") !== "magiclink" || !access_token || !refresh_token) {
    return false;
  }
  // Validate with Auth before initializing a client that writes session cookies.
  // Failed links must not overwrite an existing session or persist an unverified one.
  try {
    const verifier = createEphemeralAuthClient();
    const { data, error } = await verifier.auth.getUser(access_token);
    if (error || !data.user) return false;
  } catch {
    return false;
  }
  const client = createClient();
  const { error } = await client.auth.setSession({ access_token, refresh_token });
  return !error;
}
