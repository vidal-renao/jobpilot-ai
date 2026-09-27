import { describe, expect, it } from "vitest";

import {
  DESKTOP_NAV_FOOTER,
  DESKTOP_NAV_PRIMARY,
  MOBILE_NAV_TABS,
  MOBILE_MORE_ITEMS,
  isNavItemActive,
} from "@/lib/navigation/nav-config";

describe("nav-config", () => {
  it("keeps all primary and account destinations reachable on mobile", () => {
    const mobileDestinations = new Set([...MOBILE_NAV_TABS, ...MOBILE_MORE_ITEMS].map(item => item.href));
    for (const item of [...DESKTOP_NAV_PRIMARY, ...DESKTOP_NAV_FOOTER]) {
      expect(mobileDestinations.has(item.href)).toBe(true);
    }
    expect(MOBILE_NAV_TABS).toHaveLength(5);
    expect(new Set(DESKTOP_NAV_PRIMARY.map(item => item.href)).size).toBe(DESKTOP_NAV_PRIMARY.length);
  });

  describe("isNavItemActive", () => {
    it("matches the Dashboard item only on the exact root path", () => {
      expect(isNavItemActive("/", "/")).toBe(true);
      expect(isNavItemActive("/jobs", "/")).toBe(false);
    });

    it("matches a section's own path", () => {
      expect(isNavItemActive("/profile", "/profile")).toBe(true);
    });

    it("keeps a section active for its sub-routes", () => {
      expect(isNavItemActive("/profile/work-experience", "/profile")).toBe(
        true,
      );
    });

    it("does not cross-match unrelated sections", () => {
      expect(isNavItemActive("/jobs", "/applications")).toBe(false);
    });
  });
});
