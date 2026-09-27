import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

import { BottomTabBar } from "@/components/sections/bottom-tab-bar";

describe("BottomTabBar", () => {
  it("renders the canonical 5-tab mobile navigation", () => {
    render(<BottomTabBar />);
    for (const label of ["Inicio", "Mi perfil", "Ofertas", "Candidaturas", "Más"]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("marks Home active on the root route", () => {
    render(<BottomTabBar />);
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("is hidden at lg and above (mobile-only chrome, DESIGN_NORMALIZATION_PLAN.md §14)", () => {
    render(<BottomTabBar />);
    const nav = screen.getByRole("navigation", { name: "Principal" });
    expect(nav.className).toContain("lg:hidden");
  });
});
