"use client";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useI18n();
  useEffect(() => {
    console.error("JobPilot dashboard error", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[55vh] w-full max-w-2xl items-center justify-center px-4">
      <section className="w-full rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-red-700">!</div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-950">{t("JobPilot no pudo cargar esta sección")}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{t("La sesión sigue protegida. Puedes reintentar la carga o volver al panel principal.")}</p>
        {error.digest ? (
          <p className="mt-3 text-xs text-slate-400">{t("Referencia:")}{error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >{t("Reintentar")}</button>
          <Link
            href="/"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >{t("Volver al inicio")}</Link>
        </div>
      </section>
    </div>
  );
}
