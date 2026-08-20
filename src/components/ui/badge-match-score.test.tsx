import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MatchScoreBadge } from "@/components/ui/badge-match-score";

describe("MatchScoreBadge", () => {
  it("renders the rounded percentage", () => {
    render(<MatchScoreBadge score={91.7} />);
    expect(screen.getByText("92%")).toBeInTheDocument();
  });

  it("clamps out-of-range scores into 0-100", () => {
    render(<MatchScoreBadge score={140} />);
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("clamps negative scores to 0", () => {
    render(<MatchScoreBadge score={-5} />);
    expect(screen.getByText("0%")).toBeInTheDocument();
  });
});
