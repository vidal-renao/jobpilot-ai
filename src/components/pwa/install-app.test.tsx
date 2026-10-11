import { describe, it, expect, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { InstallApp, detectPlatform } from "./install-app";
import { DownloadAppButton, DownloadAppCard } from "./download-app";

vi.mock("@/lib/i18n/provider", () => ({ useI18n: () => (s: string) => s }));

const UA = {
  linux: "Mozilla/5.0 (X11; Linux x86_64) jsdom",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  edgeAndroid: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36 EdgA/129.0.2792.84",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0",
};
const setUa = (ua: string) => Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });
const promptEvent = (prompt = vi.fn().mockResolvedValue(undefined)) => Object.assign(new Event("beforeinstallprompt"), { prompt, userChoice: Promise.resolve({ outcome: "accepted" as const }) });
const qr = { qrSvg: "<svg data-testid='qr'></svg>", installUrl: "https://jobpilot.example/install" };

afterEach(() => { setUa(UA.linux); window.__jobpilotInstallPrompt = undefined; });

describe("DownloadAppButton", () => {
  it("opens the browser's own install dialog when offered (Chrome/Edge)", async () => {
    const prompt = vi.fn().mockResolvedValue(undefined);
    render(<DownloadAppButton {...qr} />);
    act(() => { window.dispatchEvent(promptEvent(prompt)); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Descargar app" })); });
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.getByText(/App instalada/)).toBeTruthy();
  });

  it("uses an install event captured before hydration", async () => {
    const prompt = vi.fn().mockResolvedValue(undefined);
    window.__jobpilotInstallPrompt = promptEvent(prompt);
    render(<DownloadAppButton {...qr} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Descargar app" })); });
    expect(prompt).toHaveBeenCalledOnce();
    expect(window.__jobpilotInstallPrompt).toBeNull();
  });

  it.each([
    ["Samsung Internet", UA.samsung, "Elige «Añadir página a» → «Pantalla de inicio»."],
    ["Edge on Android", UA.edgeAndroid, "Pulsa «Añadir al teléfono» o «Añadir a pantalla de inicio»."],
    ["iPhone Safari", UA.iphone, "Desliza y elige «Añadir a pantalla de inicio»."],
    ["Firefox desktop", UA.firefox, "Este navegador no permite instalar apps web."],
  ])("guides %s step by step and closes with Escape", (_name, ua, step) => {
    setUa(ua);
    render(<DownloadAppButton {...qr} />);
    fireEvent.click(screen.getByRole("button", { name: "Descargar app" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(step)).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets the user switch to another device's steps", () => {
    setUa(UA.samsung);
    render(<DownloadAppButton {...qr} />);
    fireEvent.click(screen.getByRole("button", { name: "Descargar app" }));
    fireEvent.click(screen.getByRole("button", { name: "iPhone / iPad" }));
    expect(screen.getByText("Pulsa Compartir (el cuadrado con la flecha hacia arriba).")).toBeTruthy();
  });
});

describe("DownloadAppCard", () => {
  it("shows the logo, the download button and the QR code; hidden inside the installed app", () => {
    const { unmount } = render(<DownloadAppCard {...qr} />);
    expect(screen.getByAltText("Logo de JobPilot AI")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Descargar app" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Código QR para instalar JobPilot" }).innerHTML).toContain("svg");
    unmount();
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
    render(<DownloadAppCard {...qr} />);
    expect(screen.queryByRole("button", { name: "Descargar app" })).toBeNull();
    Object.defineProperty(navigator, "standalone", { value: undefined, configurable: true });
  });
});

describe("InstallApp (Settings / menu)", () => {
  it("shows the Samsung steps inline", () => {
    setUa(UA.samsung);
    render(<InstallApp />);
    fireEvent.click(screen.getByRole("button", { name: "Cómo instalar" }));
    expect(screen.getByText("Elige «Añadir página a» → «Pantalla de inicio».")).toBeTruthy();
  });

  it("detects browsers", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36")).toBe("android-chrome");
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0 Mobile Safari/537.36")).toBe("in-app");
    expect(detectPlatform(UA.edgeAndroid)).toBe("android-edge");
    expect(detectPlatform(UA.samsung)).toBe("samsung");
    expect(detectPlatform(UA.iphone)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", 5)).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15")).toBe("mac-safari");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36 Edg/129.0.2792.79")).toBe("desktop-edge");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36")).toBe("desktop-chrome");
    expect(detectPlatform(UA.firefox)).toBe("other");
  });
});
