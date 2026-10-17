import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { authorizeUrl, microsoftConfig, pkcePair, refreshTokens, SEND_SCOPES } from "./oauth";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const env = () => { vi.stubEnv("MS_GRAPH_CLIENT_ID", "client"); vi.stubEnv("MS_GRAPH_CLIENT_SECRET", "secret"); vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.test/"); };
describe("Microsoft OAuth", () => {
  it("builds a PKCE authorize URL for personal accounts with read-only mail scope", () => {
    env();
    const { challenge, verifier } = pkcePair();
    expect(verifier).not.toBe(challenge);
    const url = new URL(authorizeUrl(microsoftConfig(), "state-1", challenge));
    expect(url.origin + url.pathname).toBe("https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize");
    expect(url.searchParams.get("redirect_uri")).toBe("https://app.test/api/integrations/microsoft/callback");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("offline_access openid email User.Read Mail.Read");
    expect(url.searchParams.get("scope")).not.toMatch(/ReadWrite|Send/);
  });
  it("fails closed when unconfigured or tenant is malformed", () => {
    expect(() => microsoftConfig()).toThrow();
    env(); vi.stubEnv("MS_GRAPH_TENANT", "evil.test/x");
    expect(() => microsoftConfig()).toThrow("Invalid MS_GRAPH_TENANT");
  });
  it("maps revoked consent to a stable error code", async () => {
    env();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })));
    await expect(refreshTokens(microsoftConfig(), "rt")).rejects.toThrow("MS_CONSENT_REVOKED");
  });
  it("adds Mail.Send only when the user opts in to sending", () => {
    env();
    const url = new URL(authorizeUrl(microsoftConfig(), "s", pkcePair().challenge, SEND_SCOPES));
    expect(url.searchParams.get("scope")).toBe("offline_access openid email User.Read Mail.Read Mail.Send");
    expect(url.searchParams.get("scope")).not.toMatch(/ReadWrite/);
  });
});
