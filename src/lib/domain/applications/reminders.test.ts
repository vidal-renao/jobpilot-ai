import { describe, expect, it } from "vitest";
import { calendarDate, followUpReminders } from "./reminders";

describe("follow-up reminders", () => {
  it("respects the account calendar around midnight", () => {
    const now = new Date("2026-09-26T23:30:00Z");
    expect(calendarDate(now, "Europe/Zurich")).toBe("2026-09-27");
    expect(calendarDate(now, "UTC")).toBe("2026-09-26");
  });
  it("orders real dated, open applications and excludes closed or undated ones", () => {
    const make = (id: string, status: string, date: string | null) => ({ id, job_id: id, status, follow_up_date: date });
    const result = followUpReminders([
      make("future", "interview", "2026-09-30"), make("closed", "rejected", "2026-09-20"), make("offer", "offer", "2026-09-20"),
      make("today", "applied", "2026-09-27"), make("past", "preparing", "2026-09-25"),
      make("none", "applied", null), make("withdrawn", "withdrawn", "2026-09-25"),
    ], "2026-09-27");
    expect(result.map(item => [item.id, item.timing])).toEqual([["past", "overdue"], ["today", "today"], ["future", "upcoming"]]);
  });
});
