import type { Metadata } from "next";
import Link from "next/link";
import { getTranslator } from "@/lib/i18n/server";
import { installQr } from "@/lib/pwa/qr";
import { InstallPanel } from "./install-panel";

export const metadata: Metadata = {
  title: "Descargar JobPilot AI",
  description: "Instala JobPilot AI en Android, iPhone, iPad, Windows o Mac.",
};

/** Public landing reached from the QR code: no session needed, no personal data. */
export default async function InstallPage() {
  const [t, qr] = await Promise.all([getTranslator(), installQr()]);
  return (
    <main className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-gradient-to-b from-[#0a2350] via-[#0b3f8c] to-[#f7f9fb] px-4 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.06]" />
      <div className="relative flex flex-col items-center text-center text-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- static app icon */}
        <img src="/icons/icon-512.png" alt={t("Logo de JobPilot AI")} width={96} height={96} className="h-24 w-24 rounded-[1.6rem] shadow-2xl shadow-blue-950/50 ring-1 ring-white/25" />
        <h1 className="mt-5 font-headline text-3xl font-semibold tracking-tight">JobPilot <span className="text-[#a9d8ee]">AI</span></h1>
        <p className="mt-2 max-w-sm text-sm leading-6 text-blue-100/90">{t("Ofertas compatibles, CV y carta en el idioma de cada oferta, y tus candidaturas al día.")}</p>
      </div>
      <InstallPanel qrSvg={qr.svg} installUrl={qr.url} />
      <Link href="/" className="relative mt-6 text-sm font-semibold text-[#0058be] hover:underline">{t("Ya la tengo · Abrir JobPilot →")}</Link>
    </main>
  );
}
