import { describe, it, expect, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { InstallApp, detectPlatform } from "./install-app";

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

  it("shows Samsung Internet steps on a Galaxy without a native prompt", () => {
    setUa("Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36");
    render(<InstallApp />);
    fireEvent.click(screen.getByRole("button", { name: "Cómo instalar" }));
    expect(screen.getByText(/En Samsung Internet, pulsa el icono de descarga/)).toBeTruthy();
  });

  it("uses an install event captured before hydration", async () => {
    const prompt = vi.fn().mockResolvedValue(undefined);
    window.__jobpilotInstallPrompt = Object.assign(new Event("beforeinstallprompt"), { prompt, userChoice: Promise.resolve({ outcome: "accepted" as const }) });
    render(<InstallApp variant="menu" />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Instalar la app" })); });
    expect(prompt).toHaveBeenCalledOnce();
    expect(window.__jobpilotInstallPrompt).toBeNull();
  });

  it("detects browsers", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36")).toBe("android-chrome");
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0 Mobile Safari/537.36")).toBe("in-app");
    expect(detectPlatform("Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0")).toBe("android-other");
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36 EdgA/129.0.2792.84")).toBe("android-edge");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36 Edg/129.0.2792.79")).toBe("desktop-edge");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36")).toBe("desktop-chrome");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0")).toBe("other");
  });
});
