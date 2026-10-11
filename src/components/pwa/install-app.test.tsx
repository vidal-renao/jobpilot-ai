import { describe, it, expect, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { InstallApp } from "./install-app";

vi.mock("@/lib/i18n/provider", () => ({ useI18n: () => (s: string) => s }));

const setUa = (ua: string) => Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });

describe("InstallApp", () => {
  afterEach(() => setUa("Mozilla/5.0 (X11; Linux x86_64) jsdom"));

  it("uses the native prompt where the browser offers one", async () => {
    render(<InstallApp />);
    expect(screen.queryByRole("button")).toBeNull();
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt, userChoice: Promise.resolve({ outcome: "accepted" as const }) });
    act(() => { window.dispatchEvent(event); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Instalar" })); });
    expect(prompt).toHaveBeenCalledOnce();
  });

  it("explains Add to Home Screen on iPhone", () => {
    setUa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
    render(<InstallApp />);
    fireEvent.click(screen.getByRole("button", { name: "Cómo instalar" }));
    expect(screen.getByText("En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».")).toBeTruthy();
  });

  it("stays hidden when already installed", () => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    setUa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1");
    render(<InstallApp />);
    expect(screen.queryByRole("button")).toBeNull();
    Object.defineProperty(navigator, "standalone", { value: undefined, configurable: true });
  });
});
