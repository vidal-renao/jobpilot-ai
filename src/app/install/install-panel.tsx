"use client";
import { useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";
import { DownloadAppButton } from "@/components/pwa/download-app";
import { InstallGuide } from "@/components/pwa/install-guide";
import { QrTile } from "@/components/pwa/qr-tile";
import { useInstall } from "@/components/pwa/use-install";

/** Install card on /install: one-tap install where the browser allows it, guided steps otherwise. */
export function InstallPanel({ qrSvg, installUrl }: { qrSvg: string; installUrl: string }) {
  const t = useI18n();
  const { platform, installed } = useInstall();
  const steps = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(false);
  const highlight = () => {
    steps.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(true);
    window.setTimeout(() => setFlash(false), 1600);
  };
  const desktop = platform === "desktop-edge" || platform === "desktop-chrome" || platform === "mac-safari" || platform === "other";
  return (
    <section className="relative mt-8 w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl shadow-blue-950/20 sm:p-7">
      {installed ? (
        <p className="text-center text-sm font-semibold text-emerald-700">✓ {t("JobPilot ya está instalada en este dispositivo.")}</p>
      ) : (
        <>
          <DownloadAppButton qrSvg={qrSvg} installUrl={installUrl} tone="brand" className="w-full py-3.5 text-base" onGuide={highlight} />
          <p className="mt-2 text-center text-xs text-slate-500">{t("Gratis · sin tienda de apps · se actualiza sola")}</p>
          {platform && <div ref={steps} className={cn("-mx-2 mt-6 rounded-2xl border-t border-slate-100 px-2 pt-5 transition-colors duration-500", flash && "bg-blue-50")}><InstallGuide platform={platform} /></div>}
        </>
      )}
      {desktop && (
        <div className="mt-6 flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
          <QrTile svg={qrSvg} label={t("Código QR para instalar JobPilot")} />
          <p className="text-sm leading-6 text-slate-600">{t("¿La quieres en el móvil? Escanea este código con la cámara.")}</p>
        </div>
      )}
    </section>
  );
}
