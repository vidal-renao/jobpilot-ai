import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Delegated, read-only access to the signed-in user's mailbox. offline_access = refresh token. */
export const SCOPES = ["offline_access", "openid", "email", "User.Read", "Mail.Read"] as const;
/** Opt-in (owner sign-off 2026-10-17): sending an application the user reviewed and confirmed. */
export const SEND_SCOPES = [...SCOPES, "Mail.Send"] as const;
export type ScopeSet = readonly string[];

export interface MicrosoftConfig { clientId: string; clientSecret: string; tenant: string; redirectUri: string }

export function microsoftConfig(): MicrosoftConfig {
  const clientId = process.env.MS_GRAPH_CLIENT_ID ?? "";
  const clientSecret = process.env.MS_GRAPH_CLIENT_SECRET ?? "";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const tenant = process.env.MS_GRAPH_TENANT || "consumers";
  if (!clientId || !clientSecret || !/^https?:\/\//.test(appUrl)) throw new Error("Microsoft integration is not configured");
  if (!/^(consumers|common|organizations|[0-9a-f-]{36})$/i.test(tenant)) throw new Error("Invalid MS_GRAPH_TENANT");
  return { clientId, clientSecret, tenant, redirectUri: `${appUrl.replace(/\/$/, "")}/api/integrations/microsoft/callback` };
}

export function pkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function authorizeUrl(config: MicrosoftConfig, state: string, challenge: string, scopes: ScopeSet = SCOPES) {
  const url = new URL(`https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: config.redirectUri,
    response_mode: "query",
    scope: scopes.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

export interface TokenSet { accessToken: string; refreshToken: string; expiresIn: number }

async function tokenRequest(config: MicrosoftConfig, body: Record<string, string>, scopes: ScopeSet = SCOPES): Promise<TokenSet> {
  const response = await fetch(`https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, scope: scopes.join(" "), ...body }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok || typeof json.access_token !== "string" || typeof json.refresh_token !== "string") {
    // invalid_grant = revoked/expired consent: the connection must be re-authorised.
    throw new Error(json.error === "invalid_grant" ? "MS_CONSENT_REVOKED" : "MS_TOKEN_REQUEST_FAILED");
  }
  return { accessToken: json.access_token, refreshToken: json.refresh_token, expiresIn: Number(json.expires_in ?? 3600) };
}

export function exchangeCode(config: MicrosoftConfig, code: string, verifier: string, scopes: ScopeSet = SCOPES) {
  return tokenRequest(config, { grant_type: "authorization_code", code, redirect_uri: config.redirectUri, code_verifier: verifier }, scopes);
}

export function refreshTokens(config: MicrosoftConfig, refreshToken: string, scopes: ScopeSet = SCOPES) {
  return tokenRequest(config, { grant_type: "refresh_token", refresh_token: refreshToken }, scopes);
}
