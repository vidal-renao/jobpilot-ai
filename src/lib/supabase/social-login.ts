import { createClient } from "./client";

/** Google identity only: no Gmail, Drive or offline access. */
export async function signInWithGoogle(origin: string) {
  return createClient().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", origin).href,
      scopes: "openid email profile",
      queryParams: { prompt: "select_account" },
    },
  });
}

/** PKCE uses this browser's verifier; no password, email send or admin API. */
export async function signInWithGitHub(origin: string) {
  return createClient().auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: new URL("/auth/callback", origin).href,
      scopes: "user:email",
    },
  });
}
