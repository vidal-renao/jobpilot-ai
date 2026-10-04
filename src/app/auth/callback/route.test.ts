import { beforeEach, expect, it, vi } from "vitest";
const { exchange, create } = vi.hoisted(() => ({ exchange: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: create }));
import { GET } from "./route";
beforeEach(() => { vi.clearAllMocks(); create.mockResolvedValue({ auth: { exchangeCodeForSession: exchange } }); });

it("exchanges the PKCE code and ignores attacker-controlled destinations", async () => {
  exchange.mockResolvedValue({ error: null });
  const result = await GET(new Request("https://jobpilot.example/auth/callback?code=one-use&next=https://evil.example", { headers: { "x-forwarded-host": "evil.example" } }));
  expect(exchange).toHaveBeenCalledWith("one-use");
  expect(result.headers.get("location")).toBe("https://jobpilot.example/");
  expect(result.headers.get("cache-control")).toContain("no-store");
  expect(result.headers.get("referrer-policy")).toBe("no-referrer");
});

it.each(["", "?error=access_denied", "?code=unused&error=access_denied"])("rejects missing or denied callbacks %s", async (query) => {
  const result = await GET(new Request(`https://jobpilot.example/auth/callback${query}`));
  expect(create).not.toHaveBeenCalled();
  expect(result.headers.get("location")).toBe("https://jobpilot.example/auth/error");
});

it.each([false, true])("rejects expired codes or network failures without leaking details (%s)", async (throws) => {
  if (throws) exchange.mockRejectedValue(new Error("secret detail"));
  else exchange.mockResolvedValue({ error: { message: "secret detail" } });
  const result = await GET(new Request("https://jobpilot.example/auth/callback?code=expired"));
  expect(result.headers.get("location")).toBe("https://jobpilot.example/auth/error");
});
