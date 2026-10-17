import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { exchangeCode, microsoftConfig, SCOPES, SEND_SCOPES } from "@/lib/integrations/microsoft/oauth";
import { safeReturnPath } from "@/lib/integrations/microsoft/return-path";
import { mailboxAddress } from "@/lib/integrations/microsoft/graph";
import { tokenAad } from "@/lib/domain/ingestion/mail-sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_COOKIE = "jp_ms_oauth";

function back(request: NextRequest, status: string, returnTo: string | null = null) {
  const url = new URL(returnTo ?? "/settings", request.nextUrl.origin);
  url.searchParams.set("mail", status);
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_COOKIE, "", { path: "/api/integrations/microsoft", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

interface PendingAuth { state: string; verifier: string; uid: string; at: number; send?: boolean; returnTo?: string | null }

/** Approved service-role write (owner sign-off 2026-10-11): stores the encrypted refresh token for the session user only. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookie = request.cookies.get(OAUTH_COOKIE)?.value;
  if (request.nextUrl.searchParams.get("error")) return back(request, "denied");
  if (!code || !state || !cookie || code.length > 4000) return back(request, "invalid");

  let pending: PendingAuth;
  try { pending = JSON.parse(decryptSecret(cookie, "oauth")) as PendingAuth; } catch { return back(request, "invalid"); }
  if (pending.state !== state || Date.now() - pending.at > 600_000) return back(request, "invalid");

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.id !== pending.uid) return back(request, "invalid");
  const returnTo = safeReturnPath(pending.returnTo ?? null);
  const send = pending.send === true;

  try {
    const config = microsoftConfig();
    const tokens = await exchangeCode(config, code, pending.verifier, send ? SEND_SCOPES : SCOPES);
    const account = await mailboxAddress(tokens.accessToken);
    const { error } = await createAdminClient().from("mail_connections").upsert({
      user_id: user.id,
      provider: "microsoft",
      account_email: account,
      refresh_token_enc: encryptSecret(tokens.refreshToken, tokenAad(user.id, account)),
      status: "active",
      last_error: null,
      // A read-only reconnect never removes a send permission granted earlier.
      ...(send ? { can_send: true } : {}),
    }, { onConflict: "user_id,provider,account_email" });
    if (error) return back(request, "error", returnTo);
    return back(request, send ? "send_connected" : "connected", returnTo);
  } catch {
    return back(request, "error", returnTo);
  }
}
