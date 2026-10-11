import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("@/lib/domain/ingestion/inbound", () => ({
  ingestAlertEmail: vi.fn().mockResolvedValue({ ignored: false, source: "jobs-ch", parsed: 2, written: 2 }),
}));
import { ingestAlertEmail } from "@/lib/domain/ingestion/inbound";
import { POST } from "./route";

const SECRET = "s".repeat(40);
const OWNER = "8f14e45f-ceea-467a-9575-3c1a7f2b9d10";
const body = JSON.stringify({ messageId: "m1", from: "alerts@jobs.ch", html: "<p/>" });
const req = (authorization: string, payload = body) =>
  new Request("https://test/api/inbound/email", { method: "POST", headers: { authorization, "content-type": "application/json" }, body: payload });

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("inbound job-alert endpoint", () => {
  it("rejects missing, wrong, short or unconfigured secrets before any processing", async () => {
    vi.stubEnv("INBOUND_EMAIL_SECRET", SECRET);
    for (const auth of ["", "Bearer wrong", `Bearer ${SECRET}x`]) expect((await POST(req(auth))).status).toBe(401);
    vi.stubEnv("INBOUND_EMAIL_SECRET", "short");
    expect((await POST(req("Bearer short"))).status).toBe(401);
    expect(ingestAlertEmail).not.toHaveBeenCalled();
  });

  it("refuses to ingest without a configured owner", async () => {
    vi.stubEnv("INBOUND_EMAIL_SECRET", SECRET);
    vi.stubEnv("INBOUND_EMAIL_OWNER_ID", "not-a-uuid");
    expect((await POST(req(`Bearer ${SECRET}`))).status).toBe(503);
    expect(ingestAlertEmail).not.toHaveBeenCalled();
  });

  it("validates the payload and ingests with the server secret", async () => {
    vi.stubEnv("INBOUND_EMAIL_SECRET", SECRET);
    vi.stubEnv("INBOUND_EMAIL_OWNER_ID", OWNER);
    expect((await POST(req(`Bearer ${SECRET}`, "{not json"))).status).toBe(400);
    expect((await POST(req(`Bearer ${SECRET}`, JSON.stringify({ from: "x" })))).status).toBe(400);
    const ok = await POST(req(`Bearer ${SECRET}`));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ignored: false, source: "jobs-ch", parsed: 2, written: 2 });
    expect(vi.mocked(ingestAlertEmail).mock.calls[0][1]).toBe(OWNER);
  });
});
