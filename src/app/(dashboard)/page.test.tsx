import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DashboardPage from "@/app/(dashboard)/page";

describe("DashboardPage", () => {
  it("renders every section from the Stitch Dashboard screen with demo data", () => {
    render(<DashboardPage />);

    // Greeting/header
    expect(screen.getByText(/Vidal Reñao/)).toBeInTheDocument();

    // Metrics
    expect(screen.getByText("Applications")).toBeInTheDocument();
    expect(screen.getByText("Interviews")).toBeInTheDocument();
    expect(screen.getByText("Average Match")).toBeInTheDocument();
    expect(screen.getByText("Active Profiles")).toBeInTheDocument();

    // Profile strength
    expect(screen.getByText("Profile strength")).toBeInTheDocument();

    // Professional profiles
    expect(screen.getByText("Professional Profiles")).toBeInTheDocument();
    expect(screen.getByText("IT Specialist")).toBeInTheDocument();

    // Best job matches (title also appears in Recent applications' demo data)
    expect(screen.getByText("Best job matches")).toBeInTheDocument();
    expect(screen.getAllByText("ICT Support Engineer").length).toBeGreaterThan(
      0,
    );

    // Recent applications
    expect(screen.getByText("Recent applications")).toBeInTheDocument();

    // AI insight — always attributed, never presented as plain fact
    expect(
      screen.getByText(/matches 89% of recently added infrastructure roles/),
    ).toBeInTheDocument();
  });
});
