"use client";
import { useI18n } from "@/lib/i18n/provider";


import { useState, useTransition } from "react";

import { ApplicationDetails } from "./application-details";
import { setApplicationStatus } from "@/app/(dashboard)/jobs/actions";

type Item = {
  notes: {id:string;body:string}[];
  id: string;
  jobId: string;
  position: string;
  company: string;
  location: string;
  status: string;
  applicationDate: string | null;
  followUpDate: string | null;
  directJobUrl: string;
};

const LABELS: Record<string, string> = {
  not_applied: "Sin aplicar",
  preparing: "Preparando",
  applied: "Aplicado",
  interview: "Entrevista",
  rejected: "Rechazado",
  offer: "Oferta",
};

export function ApplicationsTracker({ items }: { items: Item[] }) {
  const t = useI18n();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const active = items.filter((item) => !["rejected", "offer"].includes(item.status));
  const interviews = items.filter((item) => item.status === "interview").length;
  const offers = items.filter((item) => item.status === "offer").length;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">{t("Application Pipeline")}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{t("Candidaturas bajo control")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{t("Mueve cada oportunidad por el pipeline y vuelve al anuncio original cuando necesites preparar el siguiente paso.")}</p>
        <div className="mt-6 grid grid-cols-3 gap-3 sm:max-w-xl">
          <Metric value={active.length} label={t("Activas")} />
          <Metric value={interviews} label={t("Entrevistas")} />
          <Metric value={offers} label={t("Ofertas")} />
        </div>
      </section>

      {error && <p role="alert" className="text-error">{t(error)}</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-blue-700">{item.company}</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-950">{item.position}</h2>
                <p className="mt-1 text-sm text-slate-500">{item.location}</p>
              </div>
              <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">{t(LABELS[item.status] ?? item.status)}</span>
            </div>
            <div className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
              <div>{t("Aplicado:")}{item.applicationDate ?? "—"}</div>
              <div>{t("Seguimiento:")}{item.followUpDate ?? "—"}</div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <select aria-label={`Estado de ${item.position}`} disabled={pending} value={item.status} onChange={(e) => startTransition(async () => {try {setError(""); await setApplicationStatus(item.jobId, e.target.value);} catch {setError("No se pudo cambiar el estado. Inténtalo de nuevo.");}})} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">
                {Object.entries(LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
              </select>
              {item.directJobUrl && <a href={item.directJobUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">{t("Abrir oferta ↗")}</a>}
            </div>
            <ApplicationDetails item={item} />
          </article>
        ))}
      </div>

      {!items.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t("Aún no hay candidaturas. Desde Jobs cambia una oferta a “Preparando” o “Aplicado” y aparecerá aquí.")}</div>}
    </div>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3"><div className="text-2xl font-bold">{value}</div><div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}
