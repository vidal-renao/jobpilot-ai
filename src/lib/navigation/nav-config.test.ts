import { describe, expect, it } from "vitest";

import {
  DESKTOP_NAV_FOOTER,
  DESKTOP_NAV_PRIMARY,
  MOBILE_NAV_TABS,
  isNavItemActive,
} from "@/lib/navigation/nav-config";

describe("nav-config", () => {
  it("defines the canonical 5-item desktop primary nav in order", () => {
    expect(DESKTOP_NAV_PRIMARY.map((item) => item.label)).toEqual([
      "Dashboard",
      "Jobs",
      "Applications",
      "Documents",
      "Profile",
    ]);
  });

  it("defines Help and Settings in the desktop footer", () => {
    expect(DESKTOP_NAV_FOOTER.map((item) => item.label)).toEqual([
      "Help",
      "Settings",
    ]);
  });

  it("defines exactly 5 mobile tabs (bottom-nav UX constraint)", () => {
    expect(MOBILE_NAV_TABS).toHaveLength(5);
    expect(MOBILE_NAV_TABS.map((item) => item.label)).toEqual([
      "Home",
      "Profile",
      "Jobs",
      "Applications",
      "More",
    ]);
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
