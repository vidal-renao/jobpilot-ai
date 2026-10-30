import { describe, it, expect, vi } from "vitest";
const getUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
const sync = vi.fn().mockResolvedValue({ skipped: false, connections: [{ id: "c1", scanned: 5, alerts: 2, written: 7, failed: 0 }] });
vi.mock("@/lib/domain/ingestion/mail-sync", () => ({ syncMailConnections: (...a: unknown[]) => sync(...a) }));
import { POST } from "./route";
describe("on-demand mail sync", () => {
  it("requires a session, scopes to the session user and rate-limits", async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    expect((await POST()).status).toBe(401);
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const ok = await POST();
    expect(await ok.json()).toEqual({ alerts: 2, written: 7, errors: 0, events: 0 });
    expect(sync).toHaveBeenCalledWith({ userId: "u1" });
    expect((await POST()).status).toBe(429);
  });
});
