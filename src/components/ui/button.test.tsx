import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";

describe("Button", () => {
  it("renders its children", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("is disabled and aria-busy while loading", () => {
    render(<Button loading>Submitting</Button>);
    const button = screen.getByRole("button", { name: /submitting/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("fires onClick when enabled", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Continue</Button>);
    screen.getByRole("button", { name: "Continue" }).click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    "primary",
    "secondary",
    "ai-action",
    "destructive",
    "ghost",
  ] as const)("renders the %s variant without crashing", (variant) => {
    render(<Button variant={variant}>Action</Button>);
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
  });
});
