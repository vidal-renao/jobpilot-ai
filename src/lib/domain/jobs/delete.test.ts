import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user" }));
import { deleteOwnJobs, outcomeOf } from "./delete";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("deleteOwnJobs", () => {
  it("maps RPC refusals to outcomes", () => {
    expect(outcomeOf(undefined)).toBe("deleted");
    expect(outcomeOf("Job has a sent application")).toBe("kept_sent");
    expect(outcomeOf("Job not found")).toBe("not_owned");
    expect(outcomeOf("boom")).toBe("failed");
  });

  it("deletes each own job once and counts what was kept", async () => {
    rpc.mockImplementation(async (_name: string, { p_job }: { p_job: string }) =>
      ({ error: p_job === id(2) ? { message: "Job has a sent application" } : p_job === id(3) ? { message: "Job not found" } : null }));
    const result = await deleteOwnJobs([id(1), id(2), id(3), id(1), id(4)]);
    expect(result).toEqual({ deleted: 2, keptSent: 1, notOwned: 1, failed: 0 });
    expect(rpc).toHaveBeenCalledTimes(4);
    expect(rpc).toHaveBeenCalledWith("delete_user_job", { p_job: id(1) });
  });

  it("rejects empty or invalid selections", async () => {
    await expect(deleteOwnJobs([])).rejects.toThrow("Selecciona entre 1 y 300 ofertas.");
    await expect(deleteOwnJobs(["not-a-uuid"])).rejects.toThrow();
  });
});
