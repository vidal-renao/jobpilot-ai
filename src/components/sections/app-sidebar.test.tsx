import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/jobs",
}));

import { AppSidebar } from "@/components/sections/app-sidebar";

describe("AppSidebar", () => {
  it("renders all canonical primary and footer nav items", () => {
    render(<AppSidebar />);
    for (const label of [
      "Dashboard",
      "Jobs",
      "Applications",
      "Documents",
      "Profile",
      "Help",
      "Settings",
    ]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("marks the current route's item as the active page", () => {
    render(<AppSidebar />);
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getByRole("link", { name: "Dashboard" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("is hidden below the lg breakpoint and shown at lg and above (single structural breakpoint, DESIGN_NORMALIZATION_PLAN.md §14)", () => {
    render(<AppSidebar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav.className).toContain("hidden");
    expect(nav.className).toContain("lg:flex");
  });
});
