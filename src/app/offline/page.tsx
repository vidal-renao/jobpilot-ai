import type { Metadata } from "next";
import { getTranslator } from "@/lib/i18n/server";
import { ReloadButton } from "./reload-button";

export const metadata: Metadata = { title: "Sin conexión · JobPilot AI" };

/** Shown by the service worker when a page is opened without network. Static, no personal data. */
export default async function OfflinePage() {
  const t = await getTranslator();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0058be] font-headline text-2xl font-bold text-white">JP</span>
      <h1 className="font-headline text-2xl font-semibold tracking-tight text-slate-950">{t("Sin conexión")}</h1>
      <p className="max-w-sm text-sm leading-6 text-slate-600">{t("JobPilot necesita internet para mostrar tus ofertas y candidaturas. Comprueba la conexión e inténtalo de nuevo.")}</p>
      <ReloadButton label={t("Reintentar")} />
    </main>
  );
}
