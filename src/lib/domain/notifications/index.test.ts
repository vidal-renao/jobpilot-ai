import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: vi.fn() }));
const state = vi.hoisted(() => ({ countError: false, checkpointError: false, updates: 0 }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({
  from: (table: string) => {
    if (table === "account_settings") return {
      select: () => ({ not: () => ({ limit: async () => ({ data: [{ user_id: "u1", ntfy_topic: "jobpilot_synthetic_topic_123", notified_at: "2026-10-16T00:00:00Z", timezone: "UTC" }], error: null }) }) }),
      update: () => ({ eq: async () => { state.updates++; return { error: state.checkpointError ? { message: "failed" } : null }; } }),
    };
    const result = () => Promise.resolve({ count: 1, error: state.countError ? { message: "failed" } : null });
    const query = { select: () => query, eq: () => query, not: () => query, or: () => query, in: () => query, gt: result, lte: result };
    return query;
  },
}) }));
import { notifyUsers } from "./index";

beforeEach(() => { state.countError = false; state.checkpointError = false; state.updates = 0; vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true })); });
describe("notification checkpoints", () => {
  it("does not send or consume the window when a count query fails", async () => {
    state.countError = true;
    expect(await notifyUsers()).toEqual([{ user: "u1", sent: false, error: "NOTIFY_COUNTS_UNAVAILABLE" }]);
    expect(fetch).not.toHaveBeenCalled();
    expect(state.updates).toBe(0);
  });
  it("reports a failed checkpoint instead of claiming successful delivery", async () => {
    state.checkpointError = true;
    expect(await notifyUsers()).toEqual([{ user: "u1", sent: false, error: "NOTIFY_CHECKPOINT_FAILED" }]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("advances the checkpoint after a successful digest", async () => {
    expect(await notifyUsers()).toEqual([{ user: "u1", sent: true }]);
    expect(state.updates).toBe(1);
  });
});
