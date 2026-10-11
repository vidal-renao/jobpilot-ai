import { describe, it, expect } from "vitest";
import { freshJobsFilter } from "./freshness";
describe("job freshness", () => {
  it("keeps email alerts for 14 days and feed jobs for 48 hours", () => {
    const now = Date.parse("2026-10-11T12:00:00.000Z");
    expect(freshJobsFilter(now)).toBe('last_verified.gte."2026-10-09T12:00:00.000Z",and(verification_method.eq.email_alert,first_seen_at.gte."2026-09-27T12:00:00.000Z")');
  });
});
