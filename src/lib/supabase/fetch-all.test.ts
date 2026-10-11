import { describe, it, expect, vi } from "vitest";
import { fetchAllRows } from "./fetch-all";
describe("fetchAllRows", () => {
  it("pages past the 1000-row API cap and stops on a short page", async () => {
    const page = vi.fn(async (from: number, to: number) => ({ data: Array.from({ length: Math.max(0, Math.min(to, 1246) - from + 1) }, (_, i) => from + i), error: null }));
    const result = await fetchAllRows(page);
    expect(result.data).toHaveLength(1247);
    expect(page).toHaveBeenCalledTimes(2);
  });
  it("propagates errors and honours the safety bound", async () => {
    expect((await fetchAllRows(async () => ({ data: null, error: { message: "boom" } }))).error?.message).toBe("boom");
    const endless = vi.fn(async (from: number, to: number) => ({ data: Array.from({ length: to - from + 1 }, () => 1), error: null }));
    expect((await fetchAllRows(endless, 1000, 3000)).data).toHaveLength(3000);
  });
});
