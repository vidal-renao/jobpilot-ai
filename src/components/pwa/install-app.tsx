"use client";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  // Set by the inline capture script in the root layout: the event can fire before hydration.
  interface Window { __jobpilotInstallPrompt?: BeforeInstallPromptEvent | null }
}

export type Platform = "prompt" | "ios" | "mac-safari" | "samsung" | "android-edge" | "android-chrome" | "android-other" | "desktop-edge" | "desktop-chrome" | "in-app" | "other";
const DISMISS_KEY = "jobpilot-install-dismissed";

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

function isInstalled() {
  const nav = navigator as Navigator & { standalone?: boolean };
  const mode = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  return mode("(display-mode: standalone)") || mode("(display-mode: window-controls-overlay)") || mode("(display-mode: minimal-ui)") || nav.standalone === true;
}

const readDismissed = () => { try { return window.localStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; } };
const saveDismissed = () => { try { window.localStorage.setItem(DISMISS_KEY, "1"); } catch { /* storage unavailable */ } };

/**
 * "Install the app". Native prompt where the browser offers it (Chrome/Edge on Android,
 * Windows, macOS, ChromeOS); otherwise the exact steps for the browser in use (Samsung
 * Internet, Chrome menu, iOS Safari, Safari on macOS) or a hint to leave an in-app browser.
 * Hidden once the app runs installed. `dismissible` cards can be closed for good on this device.
 */
export function InstallApp({ variant = "card", dismissible = false }: { variant?: "card" | "menu"; dismissible?: boolean }) {
  const t = useI18n();
  const [state, setState] = useState<{ installed: boolean; platform: Platform; dismissed: boolean } | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    // Platform is only known in the browser; read it after mount to keep hydration stable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ installed: isInstalled(), platform: detectPlatform(navigator.userAgent, navigator.maxTouchPoints), dismissed: dismissible && readDismissed() });
    if (window.__jobpilotInstallPrompt) setDeferred(window.__jobpilotInstallPrompt);
    const onPrompt = (event: Event) => { event.preventDefault(); window.__jobpilotInstallPrompt = event as BeforeInstallPromptEvent; setDeferred(event as BeforeInstallPromptEvent); };
    const onInstalled = () => { window.__jobpilotInstallPrompt = null; setDeferred(null); setState((s) => (s ? { ...s, installed: true } : s)); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, [dismissible]);

  if (!state || state.installed || state.dismissed) return null;
  const platform: Platform = deferred ? "prompt" : state.platform;
  if (platform === "other") return null;

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice;
      window.__jobpilotInstallPrompt = null;
      setDeferred(null);
      return;
    }
    setHint((v) => !v);
  };
  const dismiss = () => { saveDismissed(); setState((s) => (s ? { ...s, dismissed: true } : s)); };
  const steps: Record<Exclude<Platform, "prompt" | "other">, string> = {
    ios: t("En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio»."),
    "mac-safari": t("En Safari, abre el menú Archivo y elige «Añadir al Dock»."),
    samsung: t("En Samsung Internet, pulsa el icono de descarga de la barra de direcciones o abre el menú ≡ → «Añadir página a» → «Pantalla de inicio»."),
    "android-edge": t("En Edge, abre el menú ··· de la barra inferior y pulsa «Añadir al teléfono» (o «Añadir a pantalla de inicio»)."),
    "desktop-edge": t("En Edge, pulsa el icono de instalar en la barra de direcciones o abre el menú ··· → Aplicaciones → «Instalar este sitio como una aplicación»."),
    "desktop-chrome": t("En Chrome, pulsa el icono de instalar en la barra de direcciones o abre el menú ⋮ → «Enviar, guardar y compartir» → «Instalar página como aplicación»."),
    "android-chrome": t("En Chrome, abre el menú ⋮ y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio»."),
    "android-other": t("Abre el menú del navegador y elige «Instalar» o «Añadir a pantalla de inicio»."),
    "in-app": t("Estás en el navegador interno de otra app. Ábrela en Chrome, Samsung Internet o Safari para instalarla."),
  };
  const text = platform === "prompt" ? "" : steps[platform];

  if (variant === "menu") {
    return (
      <div>
        <button type="button" onClick={install} aria-expanded={platform === "prompt" ? undefined : hint} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#0058be] hover:bg-blue-50">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
          {t("Instalar la app")}
        </button>
        {hint && <p className="px-3 pb-2 text-xs leading-5 text-slate-600">{text}</p>}
      </div>
    );
  }
  return (
    <section className="relative flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex items-start gap-3 pr-8 sm:pr-0">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0058be] font-headline font-bold text-white">JP</span>
        <div>
          <h2 className="font-semibold text-slate-950">{t("Instala JobPilot en este dispositivo")}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{t("Se abre como una app, a pantalla completa y con su propio icono.")}</p>
          {hint && <p className="mt-2 text-sm font-medium text-slate-800">{text}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={install} className={cn("rounded-xl px-4 py-2.5 text-sm font-semibold", hint && platform !== "prompt" ? "bg-white text-[#0058be] ring-1 ring-blue-200 hover:bg-blue-50" : "bg-[#0058be] text-white hover:bg-blue-800")}>
          {platform === "prompt" ? t("Instalar") : hint ? t("Entendido") : t("Cómo instalar")}
        </button>
      </div>
      {dismissible && <button type="button" onClick={dismiss} aria-label={t("Ahora no")} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-white"><svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button>}
    </section>
  );
}
