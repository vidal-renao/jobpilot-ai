import { describe, expect, it } from "vitest";
import { dayKey, groupByDay } from "./job-days";

describe("groupByDay", () => {
  it("groups by local day in the user's time zone, newest first", () => {
    const now = Date.parse("2026-10-17T12:00:00Z");
    const items = [
      { id: "a", firstSeenAt: "2026-10-17T05:54:00Z" },
      { id: "b", firstSeenAt: "2026-10-15T05:54:00Z" },
      { id: "c", firstSeenAt: "2026-10-16T22:30:00Z" }, // 00:30 on the 17th in Zurich
      { id: "d", firstSeenAt: "2026-10-16T05:00:00Z" },
    ];
    const groups = groupByDay(items, "Europe/Zurich", now);
    expect(groups.map((g) => [g.key, g.daysAgo, g.items.map((i) => i.id).join("")])).toEqual([
      ["2026-10-17", 0, "ac"], ["2026-10-16", 1, "d"], ["2026-10-15", 2, "b"],
    ]);
    expect(dayKey("2026-10-16T22:30:00Z", "UTC")).toBe("2026-10-16");
  });
});
