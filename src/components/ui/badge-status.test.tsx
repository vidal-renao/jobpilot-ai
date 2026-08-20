import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "@/components/ui/badge-status";

describe("StatusBadge", () => {
  it("renders the default label for a status", () => {
    render(<StatusBadge status="in_progress" />);
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("never conveys status by color alone — text is always present", () => {
    render(<StatusBadge status="rejected" />);
    // The visible text is the accessible signal, not just the dot color —
    // DESIGN_NORMALIZATION_PLAN.md §15.
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("accepts a custom label override", () => {
    render(<StatusBadge status="success" label="Offer received" />);
    expect(screen.getByText("Offer received")).toBeInTheDocument();
  });
});
