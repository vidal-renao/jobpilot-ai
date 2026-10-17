import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
const upsert = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => ({ upsert }) }) }));
const exchangeCode = vi.hoisted(() => vi.fn());
vi.mock("@/lib/integrations/microsoft/oauth", () => ({ microsoftConfig: () => ({}), exchangeCode, SCOPES: ["Mail.Read"], SEND_SCOPES: ["Mail.Read", "Mail.Send"] }));
vi.mock("@/lib/integrations/microsoft/graph", () => ({ mailboxAddress: vi.fn().mockResolvedValue("a@hotmail.com") }));
import { NextRequest } from "next/server";
import { encryptSecret } from "@/lib/security/crypto";
import { GET } from "./route";

const cookie = (state: string, uid = "u1", at = Date.now(), extra: Record<string, unknown> = {}) => encryptSecret(JSON.stringify({ state, verifier: "v", uid, at, ...extra }), "oauth");
const req = (query: string, value?: string) => new NextRequest(`https://app.test/api/integrations/microsoft/callback?${query}`, { headers: value ? { cookie: `jp_ms_oauth=${value}` } : {} });
const outcome = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("mail");

beforeEach(() => { vi.stubEnv("TOKEN_ENCRYPTION_KEY", "b".repeat(64)); getUser.mockResolvedValue({ data: { user: { id: "u1" } } }); upsert.mockClear(); exchangeCode.mockReset(); exchangeCode.mockResolvedValue({ accessToken: "at", refreshToken: "rt", expiresIn: 3600 }); });

describe("Microsoft OAuth callback", () => {
  it("rejects missing cookie, state mismatch, expiry and a different session user without storing anything", async () => {
    expect(outcome(await GET(req("code=c&state=s")))).toBe("invalid");
    expect(outcome(await GET(req("code=c&state=other", cookie("s"))))).toBe("invalid");
    expect(outcome(await GET(req("code=c&state=s", cookie("s", "u1", Date.now() - 700_000))))).toBe("invalid");
    expect(outcome(await GET(req("code=c&state=s", cookie("s", "someone-else"))))).toBe("invalid");
    expect(upsert).not.toHaveBeenCalled();
  });
  it("stores an encrypted token for the session user and clears the OAuth cookie", async () => {
    const r = await GET(req("code=c&state=s", cookie("s")));
    expect(outcome(r)).toBe("connected");
    const row = upsert.mock.calls[0][0] as Record<string, string>;
    expect(row).toMatchObject({ user_id: "u1", account_email: "a@hotmail.com", status: "active" });
    expect(row.refresh_token_enc).toMatch(/^v1\./);
    expect(row.refresh_token_enc).not.toContain("rt.");
    expect(r.headers.get("set-cookie")).toContain("jp_ms_oauth=;");
  });
  it("send opt-in: requests Mail.Send, marks the connection can_send and returns only to a package page", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const r = await GET(req("code=c&state=s", cookie("s", "u1", Date.now(), { send: true, returnTo: `/applications/package/${id}` })));
    expect(exchangeCode.mock.calls[0][3]).toEqual(["Mail.Read", "Mail.Send"]);
    expect(upsert.mock.calls[0][0]).toMatchObject({ can_send: true });
    const location = new URL(r.headers.get("location")!);
    expect(location.pathname).toBe(`/applications/package/${id}`);
    expect(location.searchParams.get("mail")).toBe("send_connected");
    const evil = await GET(req("code=c&state=s", cookie("s", "u1", Date.now(), { returnTo: "https://evil.test/x" })));
    expect(new URL(evil.headers.get("location")!).pathname).toBe("/settings");
    expect(upsert.mock.calls[1][0]).not.toHaveProperty("can_send");
  });
});
