"use client";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Platform = "prompt" | "ios" | "mac-safari" | "other";

function detect(): { installed: boolean; platform: Platform } {
  const nav = navigator as Navigator & { standalone?: boolean };
  const mode = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  const installed = mode("(display-mode: standalone)") || mode("(display-mode: window-controls-overlay)") || nav.standalone === true;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|FxiOS|OPR/.test(ua);
  return { installed, platform: ios ? "ios" : safari && ua.includes("Macintosh") ? "mac-safari" : "other" };
}

/**
 * "Install the app": native prompt on Chrome/Edge (Android, Windows, macOS, ChromeOS);
 * step-by-step hint on iOS/iPadOS (Share → Add to Home Screen) and Safari on macOS (Add to Dock).
 * Hidden once the app runs installed.
 */
export function InstallApp({ variant = "card" }: { variant?: "card" | "menu" }) {
  const t = useI18n();
  const [state, setState] = useState<{ installed: boolean; platform: Platform } | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    // Platform is only known in the browser; read it after mount to keep hydration stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(detect());
    const onPrompt = (event: Event) => { event.preventDefault(); setDeferred(event as BeforeInstallPromptEvent); };
    const onInstalled = () => { setDeferred(null); setState((s) => (s ? { ...s, installed: true } : s)); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!state || state.installed) return null;
  const platform: Platform = deferred ? "prompt" : state.platform;
  if (platform === "other") return null;

  const install = async () => {
    if (deferred) { await deferred.prompt(); await deferred.userChoice; setDeferred(null); return; }
    setHint((v) => !v);
  };
  const steps = platform === "ios"
    ? t("En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».")
    : t("En Safari, abre el menú Archivo y elige «Añadir al Dock».");

  if (variant === "menu") {
    return (
      <div>
        <button type="button" onClick={install} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#0058be] hover:bg-blue-50">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
          {t("Instalar la app")}
        </button>
        {hint && <p className="px-3 pb-2 text-xs leading-5 text-slate-600">{steps}</p>}
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0058be] font-headline font-bold text-white">JP</span>
        <div>
          <h2 className="font-semibold text-slate-950">{t("Instala JobPilot en este dispositivo")}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{t("Se abre como una app, a pantalla completa y desde tu pantalla de inicio o el Dock.")}</p>
          {hint && <p className="mt-2 text-sm font-medium text-slate-800">{steps}</p>}
        </div>
      </div>
      <button type="button" onClick={install} className={cn("shrink-0 rounded-xl bg-[#0058be] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800", hint && platform !== "prompt" && "bg-white text-[#0058be] ring-1 ring-blue-200 hover:bg-blue-50")}>
        {platform === "prompt" ? t("Instalar") : hint ? t("Entendido") : t("Cómo instalar")}
      </button>
    </section>
  );
}
