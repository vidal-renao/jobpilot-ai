import { createClient } from "./client";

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
