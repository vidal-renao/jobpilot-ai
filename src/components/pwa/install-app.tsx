"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { InstallGuide } from "./install-guide";
import { useInstall } from "./use-install";

export { detectPlatform, type Platform } from "./use-install";

/**
 * Compact "install" entry for Settings (card) and the mobile menu: the browser's own install
 * dialog where offered, otherwise the exact steps for the browser in use. Hidden once installed.
 */
export function InstallApp({ variant = "card" }: { variant?: "card" | "menu" }) {
  const t = useI18n();
  const { platform, installed, canPrompt, prompt } = useInstall();
  const [hint, setHint] = useState(false);
  if (!platform || installed) return null;

  const install = async () => {
    if (canPrompt && (await prompt()) === "accepted") return;
    setHint((v) => !v);
  };

  if (variant === "menu") {
    return (
      <div>
        <button type="button" onClick={install} aria-expanded={canPrompt ? undefined : hint} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#0058be] hover:bg-blue-50">
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
          {t("Instalar la app")}
        </button>
        {hint && <div className="px-3 pb-3 pt-1"><InstallGuide platform={platform} compact /></div>}
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- static app icon */}
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl shadow-sm" />
          <div>
            <h2 className="font-semibold text-slate-950">{t("Instala JobPilot en este dispositivo")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{t("Se abre como una app, a pantalla completa y con su propio icono.")}</p>
          </div>
        </div>
        <button type="button" onClick={install} className={hint ? "shrink-0 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0058be] ring-1 ring-blue-200 hover:bg-blue-50" : "shrink-0 rounded-xl bg-[#0058be] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"}>
          {canPrompt ? t("Instalar") : hint ? t("Entendido") : t("Cómo instalar")}
        </button>
      </div>
      {hint && <div className="rounded-xl bg-white p-4"><InstallGuide platform={platform} /></div>}
    </section>
  );
}
