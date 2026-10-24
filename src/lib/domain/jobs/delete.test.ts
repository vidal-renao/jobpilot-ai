import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const rpc = vi.fn();
const upsert = vi.fn();
const removed = vi.hoisted(() => ({ filters: [] as [string, unknown][], rows: [] as { job_id: string }[] }));
const from = vi.fn((table: string) => {
  if (table !== "hidden_jobs") throw new Error(`unexpected table ${table}`);
  const q: Record<string, unknown> = {};
  q.upsert = (rows: unknown, options: unknown) => upsert(rows, options);
  q.delete = () => q;
  q.eq = (column: string, value: unknown) => { removed.filters.push([column, value]); return q; };
  q.in = (column: string, value: unknown) => { removed.filters.push([column, value]); return q; };
  q.select = async () => ({ data: removed.rows, error: null });
  return q;
});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc, from }) }));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user" }));
import { deleteOwnJobs, outcomeOf, restoreHiddenJobs } from "./delete";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
beforeEach(() => { rpc.mockReset(); upsert.mockReset(); removed.filters = []; removed.rows = []; });

describe("deleteOwnJobs", () => {
  it("maps RPC refusals to outcomes", () => {
    expect(outcomeOf(undefined)).toBe("deleted");
    expect(outcomeOf("Job has a sent application")).toBe("kept_sent");
    expect(outcomeOf("Job not found")).toBe("not_owned");
    expect(outcomeOf("boom")).toBe("failed");
  });

  it("deletes own jobs and hides, only for the caller, the ones that cannot be deleted", async () => {
    rpc.mockImplementation(async (_name: string, { p_job }: { p_job: string }) =>
      ({ error: p_job === id(2) ? { message: "Job has a sent application" } : p_job === id(3) ? { message: "Job not found" } : p_job === id(5) ? { message: "boom" } : null }));
    upsert.mockResolvedValue({ error: null });
    const result = await deleteOwnJobs([id(1), id(2), id(3), id(1), id(4), id(5)]);
    expect(result).toEqual({ deleted: 2, hidden: 2, failed: 1 });
    expect(rpc).toHaveBeenCalledTimes(5);
    expect(upsert).toHaveBeenCalledWith([{ user_id: "user", job_id: id(2) }, { user_id: "user", job_id: id(3) }], { onConflict: "user_id,job_id", ignoreDuplicates: true });
  });

  it("does not touch hidden_jobs when everything was deleted, and counts a refused hide as failed", async () => {
    rpc.mockResolvedValue({ error: null });
    expect(await deleteOwnJobs([id(1)])).toEqual({ deleted: 1, hidden: 0, failed: 0 });
    expect(upsert).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ error: { message: "Job not found" } });
    upsert.mockResolvedValue({ error: { message: "new row violates row-level security policy" } });
    expect(await deleteOwnJobs([id(9)])).toEqual({ deleted: 0, hidden: 0, failed: 1 });
  });

  it("rejects empty or invalid selections", async () => {
    await expect(deleteOwnJobs([])).rejects.toThrow("Selecciona entre 1 y 300 ofertas.");
    await expect(deleteOwnJobs(["not-a-uuid"])).rejects.toThrow();
  });
});

describe("restoreHiddenJobs", () => {
  it("removes only the caller's hidden rows for the given jobs", async () => {
    removed.rows = [{ job_id: id(2) }];
    expect(await restoreHiddenJobs([id(2), id(2)])).toEqual({ restored: 1 });
    expect(removed.filters).toEqual([["user_id", "user"], ["job_id", [id(2)]]]);
  });
});
