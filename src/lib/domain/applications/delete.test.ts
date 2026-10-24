import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user-1" }));

type Call = { table: string; filters: [string, string, unknown][] };
const state = vi.hoisted(() => ({ calls: [] as Call[], deletedRows: [] as { id: string; job_id: string }[] }));
function chain(table: string) {
  const call: Call = { table, filters: [] };
  const q: Record<string, unknown> = {};
  q.delete = () => { state.calls.push(call); return q; };
  q.eq = (column: string, value: unknown) => { call.filters.push(["eq", column, value]); return q; };
  q.in = (column: string, value: unknown) => { call.filters.push(["in", column, value]); return q; };
  q.select = () => q;
  q.then = (resolve: (r: { data: unknown; error: null }) => unknown) =>
    Promise.resolve({ data: table === "applications" ? state.deletedRows : null, error: null }).then(resolve);
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: chain }) }));
import { deleteOwnApplications } from "./index";

const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000b2";
beforeEach(() => { state.calls = []; state.deletedRows = []; });

describe("deleteOwnApplications", () => {
  it("deletes only the caller's rows and the notes of those jobs", async () => {
    state.deletedRows = [{ id: A, job_id: "job-a" }, { id: B, job_id: "job-b" }];
    await expect(deleteOwnApplications([A, B, A])).resolves.toEqual({ deleted: 2 });
    expect(state.calls[0]).toEqual({ table: "applications", filters: [["eq", "user_id", "user-1"], ["in", "id", [A, B]]] });
    expect(state.calls[1]).toEqual({ table: "notes", filters: [["eq", "user_id", "user-1"], ["in", "job_id", ["job-a", "job-b"]]] });
  });

  it("touches no notes when nothing of the caller was deleted", async () => {
    await expect(deleteOwnApplications([A])).resolves.toEqual({ deleted: 0 });
    expect(state.calls.map((call) => call.table)).toEqual(["applications"]);
  });

  it("rejects empty, malformed or oversized selections", async () => {
    await expect(deleteOwnApplications([])).rejects.toThrow(/Selecciona entre 1 y 100/);
    await expect(deleteOwnApplications(["not-a-uuid"])).rejects.toThrow(/Selecciona/);
    await expect(deleteOwnApplications(Array.from({ length: 101 }, () => A))).rejects.toThrow(/Selecciona/);
    expect(state.calls).toEqual([]);
  });
});
