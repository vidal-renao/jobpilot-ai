"use client";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";
import { InstallGuide } from "./install-guide";
import { QrTile } from "./qr-tile";
import { useInstall } from "./use-install";

const DownloadGlyph = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" /></svg>
);

interface Props { qrSvg: string; installUrl: string }

/** Install dialog: native prompt when available, otherwise the steps for this browser plus the QR for another device. */
function InstallDialog({ open, onClose, qrSvg, installUrl }: Props & { open: boolean; onClose: () => void }) {
  const t = useI18n();
  const { platform } = useInstall();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open || !platform) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="install-title" className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- static app icon */}
            <img src="/icons/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 rounded-2xl shadow-md" />
            <div>
              <h2 id="install-title" className="font-headline text-lg font-semibold text-slate-950">{t("Instalar JobPilot")}</h2>
              <p className="text-sm text-slate-500">{t("Gratis · sin tienda de apps · se actualiza sola")}</p>
            </div>
          </div>
          <button ref={close} type="button" onClick={onClose} aria-label={t("Cerrar")} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto]">
          <InstallGuide platform={platform} />
          <div className="hidden flex-col items-center gap-2 rounded-2xl bg-slate-50 p-4 sm:flex">
            <QrTile svg={qrSvg} label={t("Código QR para instalar JobPilot")} />
            <p className="max-w-[10rem] text-center text-xs leading-5 text-slate-500">{t("Escanéalo con la cámara del móvil para instalarla allí.")}</p>
            <p className="max-w-[10rem] truncate text-center text-[11px] text-slate-400">{installUrl.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Descargar app" button: native install dialog where available, guided steps everywhere else. */
export function DownloadAppButton({ qrSvg, installUrl, tone = "light", className, onGuide }: Props & { tone?: "light" | "brand"; className?: string; onGuide?: () => void }) {
  const t = useI18n();
  const { canPrompt, prompt, installed } = useInstall();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const onClick = async () => {
    if (canPrompt) {
      const outcome = await prompt();
      if (outcome === "accepted") { setDone(true); return; }
    }
    // Pages that already show the steps (/install) highlight them instead of opening a dialog.
    if (onGuide) onGuide(); else setOpen(true);
  };
  if (installed || done) {
    return <span className={cn("inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold", tone === "light" ? "bg-white/15 text-white" : "bg-emerald-50 text-emerald-800", className)}>✓ {t("App instalada")}</span>;
  }
  return (
    <>
      <button type="button" onClick={onClick} className={cn("group inline-flex items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition active:scale-[.98]",
        tone === "light" ? "bg-white text-[#0b3f8c] hover:bg-blue-50" : "bg-[#0058be] text-white hover:bg-blue-800", className)}>
        <DownloadGlyph className="h-5 w-5 transition group-hover:translate-y-0.5" />
        {t("Descargar app")}
      </button>
      <InstallDialog open={open} onClose={() => setOpen(false)} qrSvg={qrSvg} installUrl={installUrl} />
    </>
  );
}

const PlatformBadges = () => {
  const t = useI18n();
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-blue-100/80">
      {["Android", "iPhone / iPad", "Windows", "Mac"].map((name) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden className="h-1 w-1 rounded-full bg-[#7FC3E0]" />{t(name)}</li>)}
    </ul>
  );
};

/** Dashboard banner: app icon, "Descargar app" and the QR to install on a phone. Hidden inside the installed app. */
export function DownloadAppCard({ qrSvg, installUrl }: Props) {
  const t = useI18n();
  const { installed } = useInstall();
  if (installed) return null;
  return (
    <section aria-labelledby="download-app-title" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a2350] via-[#0b3f8c] to-[#0058be] p-5 text-white shadow-lg shadow-blue-950/20 sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/[0.06]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-[#7FC3E0]/10" />
      <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- static app icon */}
          <img src="/icons/icon-192.png" alt={t("Logo de JobPilot AI")} width={72} height={72} className="h-16 w-16 rounded-[1.1rem] shadow-xl shadow-blue-950/40 ring-1 ring-white/25 sm:h-[72px] sm:w-[72px]" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#a9d8ee]">{t("App JobPilot AI")}</p>
            <h2 id="download-app-title" className="mt-1 font-headline text-xl font-semibold tracking-tight sm:text-2xl">{t("Llévate JobPilot en el bolsillo")}</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-blue-100/90">{t("Se abre al instante, a pantalla completa y con su propio icono. Sin tienda de apps y siempre actualizada.")}</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <DownloadAppButton qrSvg={qrSvg} installUrl={installUrl} />
              <PlatformBadges />
            </div>
          </div>
        </div>
        <div className="hidden flex-col items-center gap-2 sm:flex">
          <QrTile svg={qrSvg} label={t("Código QR para instalar JobPilot")} />
          <p className="text-xs font-medium text-blue-100/90">{t("Escanea para instalar en tu móvil")}</p>
        </div>
      </div>
    </section>
  );
}
