import { act, fireEvent, render as renderUi, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n/provider";
import { CreatorWelcome } from "./creator-welcome";

const render = (ui: ReactNode) => renderUi(<I18nProvider locale="en">{ui}</I18nProvider>);
const route = vi.hoisted(() => ({ pathname: "/install" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); route.pathname = "/install"; });
afterEach(() => { vi.useRealTimers(); });
const show = () => act(() => { vi.advanceTimersByTime(700); });

describe("creator welcome", () => {
  it("introduces the creator, links to the English portfolio and remembers dismissal", () => {
    const view = render(<CreatorWelcome />); show();
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.getByRole("link", { name: "Let’s discuss your project" })).toHaveAttribute("href", "https://vidal-pro-portfolio.vercel.app/en#contact");
    expect(screen.getByRole("link", { name: "Explore my work" })).toHaveAttribute("rel", "noopener noreferrer");
    fireEvent.click(screen.getByRole("button", { name: "Continue to JobPilot" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.unmount(); render(<CreatorWelcome />); show();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("closes with Escape and restores keyboard focus", () => {
    render(<><button>Install</button><CreatorWelcome /></>);
    const trigger = screen.getByRole("button", { name: "Install" }); trigger.focus(); show();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); expect(trigger).toHaveFocus();
  });
  it("does not interrupt password recovery", () => {
    route.pathname = "/reset-password"; render(<CreatorWelcome />); show();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("can be dismissed when browser storage is blocked", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    render(<CreatorWelcome />); show(); fireEvent.click(screen.getByRole("button", { name: "Continue to JobPilot" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); get.mockRestore(); set.mockRestore();
  });
});
