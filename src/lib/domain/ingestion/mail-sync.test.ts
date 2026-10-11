import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
const updates: Record<string, unknown>[] = [];
let leaseFree = true;
const rows = [{ id: "c1", user_id: "u1", account_email: "a@hotmail.com", refresh_token_enc: "enc", last_synced_at: "2026-10-10T00:00:00Z" }];
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => ({
  select: () => ({ eq: () => ({ limit: async () => ({ data: rows, error: null }) }) }),
  update: (values: Record<string, unknown>) => ({
    // Lease claim: update().eq().or().select(); every other write: await update().eq().
    eq: () => Object.assign(Promise.resolve({ error: null }).then((r) => { updates.push(values); return r; }), {
      or: () => ({ select: async () => ({ data: leaseFree ? [{ id: "c1" }] : [], error: null }) }),
    }),
  }),
}) }) }));
vi.mock("@/lib/security/crypto", () => ({ decryptSecret: () => "old-rt", encryptSecret: (v: string) => `sealed:${v}` }));
vi.mock("@/lib/integrations/microsoft/oauth", () => ({ microsoftConfig: () => ({}), refreshTokens: vi.fn().mockResolvedValue({ accessToken: "at", refreshToken: "new-rt", expiresIn: 3600 }) }));
vi.mock("@/lib/integrations/microsoft/graph", () => ({ messagesSince: vi.fn().mockResolvedValue([
  { internetMessageId: "<a@x>", from: "donotreply@jobalert.indeed.com", subject: "", html: "<a/>", receivedAt: "2026-10-11T05:00:00Z" },
  { internetMessageId: "<b@x>", from: "friend@example.com", subject: "", html: "private", receivedAt: "2026-10-11T06:00:00Z" },
  { internetMessageId: "<c@x>", from: "jobmail@jobs.ch", subject: "", html: "<a/>", receivedAt: "2026-10-11T07:00:00Z" },
]) }));
const ingest = vi.fn();
vi.mock("./inbound", () => ({ ingestAlertEmail: (...args: unknown[]) => ingest(...args) }));
import { syncMailConnections } from "./mail-sync";
beforeEach(() => { updates.length = 0; leaseFree = true; ingest.mockReset(); });
describe("daily mailbox sync", () => {
  it("rotates the token, ingests only alert senders and advances the cursor past failures", async () => {
    ingest.mockResolvedValueOnce({ ignored: false, written: 3 }).mockRejectedValueOnce(new Error("bad alert"));
    const result = await syncMailConnections();
    expect(updates[0]).toHaveProperty("sync_lease_until");
    expect(updates[1]).toEqual({ refresh_token_enc: "sealed:new-rt" });
    expect(ingest).toHaveBeenCalledTimes(2);
    expect(ingest.mock.calls.map((c) => (c[0] as { messageId: string }).messageId)).toEqual(["<a@x>", "<c@x>"]);
    // Jobs are written private to the mailbox owner.
    expect(ingest.mock.calls.every((c) => c[1] === "u1")).toBe(true);
    expect(updates.at(-1)).toEqual({ last_synced_at: "2026-10-11T07:00:00Z", last_error: "ALERT_PARSE_FAILED", sync_lease_until: null });
    expect(result).toEqual({ skipped: false, connections: [{ id: "c1", scanned: 3, alerts: 2, written: 3, failed: 1 }] });
  });

  it("skips a mailbox whose lease is held by a concurrent run", async () => {
    leaseFree = false;
    const result = await syncMailConnections();
    expect(ingest).not.toHaveBeenCalled();
    expect(result).toEqual({ skipped: false, connections: [{ id: "c1", error: "SYNC_IN_PROGRESS" }] });
  });
});
