import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptSecret } from "@/lib/security/crypto";
import { authorizeUrl, microsoftConfig, pkcePair, SCOPES, SEND_SCOPES } from "@/lib/integrations/microsoft/oauth";
import { safeReturnPath } from "@/lib/integrations/microsoft/return-path";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_COOKIE = "jp_ms_oauth";

export async function GET(request: Request) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let config;
  try { config = microsoftConfig(); } catch { return NextResponse.json({ error: "Microsoft integration is not configured" }, { status: 503 }); }
  const state = randomBytes(24).toString("base64url");
  const { verifier, challenge } = pkcePair();
  const params = new URL(request.url).searchParams;
  // ?send=1 adds Mail.Send (opt-in, to send applications the user reviewed); default stays read-only.
  const send = params.get("send") === "1";
  const returnTo = safeReturnPath(params.get("returnTo"));
  const response = NextResponse.redirect(authorizeUrl(config, state, challenge, send ? SEND_SCOPES : SCOPES));
  // State + PKCE verifier + user binding, encrypted and short-lived (CSRF and code-injection protection).
  response.cookies.set(OAUTH_COOKIE, encryptSecret(JSON.stringify({ state, verifier, uid: user.id, at: Date.now(), send, returnTo }), "oauth"), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/api/integrations/microsoft", maxAge: 600,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
