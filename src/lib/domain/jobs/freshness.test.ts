import { describe, it, expect } from "vitest";
import { freshJobsFilter, radarJobsFilter, sourceKindOf } from "./freshness";
describe("job freshness", () => {
  it("keeps email alerts for 14 days and feed jobs for 48 hours", () => {
    const now = Date.parse("2026-10-11T12:00:00.000Z");
    expect(freshJobsFilter(now)).toBe('last_verified.gte."2026-10-09T12:00:00.000Z",and(verification_method.eq.email_alert,first_seen_at.gte."2026-09-27T12:00:00.000Z"),verification_method.in.(user_link,user_manual)');
  });
  it("radar rows: a link or an own job, and fresh", () => {
    const now = Date.parse("2026-10-11T12:00:00.000Z");
    expect(radarJobsFilter(now)).toBe(`and(or(verified_url.not.is.null,owner_user_id.not.is.null),or(${freshJobsFilter(now)}))`);
  });
  it("classifies the origin: e-mail alert, added by the user, shared catalogue", () => {
    expect(sourceKindOf("email_alert", true)).toBe("email");
    expect(sourceKindOf("user_manual", true)).toBe("own");
    expect(sourceKindOf("user_link", true)).toBe("own");
    expect(sourceKindOf("employer_feed_and_http_title", false)).toBe("catalogue");
  });
});
