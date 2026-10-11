import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
const upsert = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => ({ upsert }) }) }));
vi.mock("@/lib/integrations/microsoft/oauth", () => ({ microsoftConfig: () => ({}), exchangeCode: vi.fn().mockResolvedValue({ accessToken: "at", refreshToken: "rt", expiresIn: 3600 }) }));
vi.mock("@/lib/integrations/microsoft/graph", () => ({ mailboxAddress: vi.fn().mockResolvedValue("a@hotmail.com") }));
import { NextRequest } from "next/server";
import { encryptSecret } from "@/lib/security/crypto";
import { GET } from "./route";

const cookie = (state: string, uid = "u1", at = Date.now()) => encryptSecret(JSON.stringify({ state, verifier: "v", uid, at }), "oauth");
const req = (query: string, value?: string) => new NextRequest(`https://app.test/api/integrations/microsoft/callback?${query}`, { headers: value ? { cookie: `jp_ms_oauth=${value}` } : {} });
const outcome = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("mail");

beforeEach(() => { vi.stubEnv("TOKEN_ENCRYPTION_KEY", "b".repeat(64)); getUser.mockResolvedValue({ data: { user: { id: "u1" } } }); upsert.mockClear(); });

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
});
