"use client";
import { useCallback, useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  // Set by the inline capture script in the root layout: the event can fire before hydration.
  interface Window { __jobpilotInstallPrompt?: BeforeInstallPromptEvent | null }
}

export type Platform = "ios" | "mac-safari" | "samsung" | "android-edge" | "android-chrome" | "android-other" | "desktop-edge" | "desktop-chrome" | "in-app" | "other";
export const PLATFORMS: Platform[] = ["android-chrome", "samsung", "android-edge", "ios", "desktop-edge", "desktop-chrome", "mac-safari"];

/** Browser and OS from the user agent; only decides which instructions to show. */
export function detectPlatform(ua: string, touchPoints = 0): Platform {
  if (/; wv\)|FBAN|FBAV|Instagram|LinkedInApp|GSA\/|Line\//.test(ua)) return "in-app";
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && touchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? "samsung" : /EdgA\//.test(ua) ? "android-edge" : /Chrome\//.test(ua) && !/OPR|Firefox/.test(ua) ? "android-chrome" : "android-other";
  if (/Edg\//.test(ua)) return "desktop-edge";
  if (/Chrome\//.test(ua) && !/OPR|Firefox/.test(ua)) return "desktop-chrome";
  if (ua.includes("Macintosh") && /Safari/.test(ua) && !/Chrome|Chromium|OPR|Firefox/.test(ua)) return "mac-safari";
  return "other";
}

export function isInstalled() {
  const nav = navigator as Navigator & { standalone?: boolean };
  const mode = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  return mode("(display-mode: standalone)") || mode("(display-mode: window-controls-overlay)") || mode("(display-mode: minimal-ui)") || nav.standalone === true;
}

export interface InstallState {
  /** null until mounted (platform is only known in the browser). */
  platform: Platform | null;
  installed: boolean;
  /** The browser offers its own install dialog (Chrome/Edge/Samsung when criteria are met). */
  canPrompt: boolean;
  /** Opens the native dialog; resolves to the outcome, or null when there is no native dialog. */
  prompt: () => Promise<"accepted" | "dismissed" | null>;
}

export function useInstall(): InstallState {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [installed, setInstalled] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only facts, read after mount for stable hydration
    setPlatform(detectPlatform(navigator.userAgent, navigator.maxTouchPoints));
    setInstalled(isInstalled());
    if (window.__jobpilotInstallPrompt) setDeferred(window.__jobpilotInstallPrompt);
    const onPrompt = (event: Event) => { event.preventDefault(); window.__jobpilotInstallPrompt = event as BeforeInstallPromptEvent; setDeferred(event as BeforeInstallPromptEvent); };
    const onInstalled = () => { window.__jobpilotInstallPrompt = null; setDeferred(null); setInstalled(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  const prompt = useCallback(async () => {
    if (!deferred) return null;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    // A prompt event can only be used once.
    window.__jobpilotInstallPrompt = null;
    setDeferred(null);
    return outcome;
  }, [deferred]);

  return { platform, installed, canPrompt: Boolean(deferred), prompt };
}
