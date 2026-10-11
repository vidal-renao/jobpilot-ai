"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";
import { PLATFORMS, type Platform } from "./use-install";

const LABEL: Record<Platform, string> = {
  "android-chrome": "Android · Chrome",
  samsung: "Samsung Internet",
  "android-edge": "Android · Edge",
  "android-other": "Android",
  ios: "iPhone / iPad",
  "desktop-edge": "Windows / Mac · Edge",
  "desktop-chrome": "Windows / Mac · Chrome",
  "mac-safari": "Mac · Safari",
  "in-app": "Navegador de otra app",
  other: "Este navegador",
};

/** Exact install steps per browser (all text in Spanish source, translated via i18n). */
export const STEPS: Record<Platform, string[]> = {
  "android-chrome": ["Abre el menú ⋮ arriba a la derecha.", "Pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».", "Confirma con «Instalar»: el icono JP aparece en tu pantalla de inicio."],
  samsung: ["Pulsa el icono de descarga de la barra de direcciones o abre el menú ≡.", "Elige «Añadir página a» → «Pantalla de inicio».", "Confirma con «Añadir»: el icono JP aparece en tu pantalla de inicio."],
  "android-edge": ["Abre el menú ··· de la barra inferior.", "Pulsa «Añadir al teléfono» o «Añadir a pantalla de inicio».", "Confirma con «Instalar»: el icono JP aparece en tu pantalla de inicio."],
  "android-other": ["Abre el menú del navegador.", "Elige «Instalar» o «Añadir a pantalla de inicio».", "Confirma: el icono JP aparece en tu pantalla de inicio."],
  ios: ["Pulsa Compartir (el cuadrado con la flecha hacia arriba).", "Desliza y elige «Añadir a pantalla de inicio».", "Confirma con «Añadir»: el icono JP aparece en tu pantalla de inicio."],
  "desktop-edge": ["Pulsa el icono de instalar en la barra de direcciones o abre el menú ···.", "Elige Aplicaciones → «Instalar este sitio como una aplicación».", "Confirma con «Instalar»: JobPilot se abre en su propia ventana."],
  "desktop-chrome": ["Pulsa el icono de instalar en la barra de direcciones o abre el menú ⋮.", "Elige «Enviar, guardar y compartir» → «Instalar página como aplicación».", "Confirma con «Instalar»: JobPilot se abre en su propia ventana."],
  "mac-safari": ["Abre el menú Archivo de Safari.", "Elige «Añadir al Dock».", "Confirma con «Añadir»: JobPilot aparece en el Dock."],
  "in-app": ["Estás en el navegador interno de otra app (Outlook, Gmail, WhatsApp…).", "Abre el menú ⋯ o ⋮ y elige «Abrir en el navegador».", "En Chrome, Edge, Samsung Internet o Safari, pulsa de nuevo «Descargar app»."],
  other: ["Este navegador no permite instalar apps web.", "Abre JobPilot en Chrome, Edge o Safari, o escanea el código QR con tu móvil."],
};

/** Steps for the detected browser, plus a switcher for any other device. */
export function InstallGuide({ platform, compact = false }: { platform: Platform; compact?: boolean }) {
  const t = useI18n();
  const [shown, setShown] = useState<Platform>(platform);
  const others = PLATFORMS.filter((p) => p !== shown);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0058be]">{shown === platform ? t("Tu dispositivo") : t("Otro dispositivo")} · {t(LABEL[shown])}</p>
        <ol className="mt-3 flex flex-col gap-3">
          {STEPS[shown].map((step, i) => (
            <li key={step} className="flex items-start gap-3">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0058be] text-xs font-bold text-white">{i + 1}</span>
              <span className="pt-0.5 text-sm leading-6 text-slate-800">{t(step)}</span>
            </li>
          ))}
        </ol>
      </div>
      {!compact && (
        <div className="border-t border-slate-100 pt-4">
          <p className="text-xs font-medium text-slate-500">{t("¿Otro dispositivo o navegador?")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {others.map((p) => (
              <button key={p} type="button" onClick={() => setShown(p)} className={cn("rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-[#0058be]")}>{t(LABEL[p])}</button>
            ))}
            {shown !== platform && <button type="button" onClick={() => setShown(platform)} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0058be]">{t("Volver a mi dispositivo")}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
