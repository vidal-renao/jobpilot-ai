"use client";
import { useState } from "react";
import Link from "next/link";
import { matchLevel } from "@/lib/domain/matching/level";
import type { WorkMode } from "@/lib/catalogue/places";
import { LEVEL_STYLES, MatchFlag } from "./match-flag";

export type RadarJob = {
  id: string;
  position: string;
  company: string;
  location: string;
  contractType: string | null;
  workload: string | null;
  skills: string[];
  datePosted: string | null;
  firstSeenAt: string;
  salary: string | null;
  sourceName: string;
  directJobUrl: string;
  verifiedAt: string;
  summary: string | null;
  score: number | null;
  /** verified: percentage from listed skills · unverified: compatible role, too few skills · null: not compatible. */
  matchState: "verified" | "unverified" | null;
  matchProfile: string | null;
  recommendation: string | null;
  whyMatch: string | null;
  isFavorite: boolean;
  applicationStatus: string;
  packageId: string | null;
  deletable: boolean;
  /** Private to this user (alert, link, manual): the user may complete it with the posting text. */
  owned: boolean;
  area: string | null;
  coords: { lat: number; lon: number } | null;
  workMode: WorkMode;
  workloadMax: number | null;
};

export const STATUS_LABELS: Record<string, string> = {
  not_applied: "Sin aplicar",
  preparing: "Preparando",
  applied: "Aplicado",
  interview: "Entrevista",
  rejected: "Rechazado",
  offer: "Oferta",
};

const STATUS_TONE: Record<string, string> = {
  not_applied: "bg-slate-100 text-slate-600",
  preparing: "bg-violet-50 text-violet-700",
  applied: "bg-blue-50 text-blue-700",
  interview: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  offer: "bg-amber-50 text-amber-800",
};

type Props = {
  job: RadarJob;
  t: (key: string) => string;
  locale: string;
  now: number;
  distance: number | null;
  selected: boolean;
  pending: boolean;
  preparing: boolean;
  onSelect: (id: string, value: boolean) => void;
  onFavorite: (job: RadarJob) => void;
  onStatus: (job: RadarJob, status: string) => void;
  onPrepare: (job: RadarJob) => void;
  onDelete: (job: RadarJob) => void;
  onVerify: (job: RadarJob, text: string) => Promise<string | null>;
};

const shortDate = (value: string | number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(value));
const ago = (days: number, locale: string) => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day");
const daysSince = (value: number, now: number) => Math.max(0, Math.floor((now - value) / 86_400_000));

export function JobCard({ job, t, locale, now, distance, selected, pending, preparing, onSelect, onFavorite, onStatus, onPrepare, onDelete, onVerify }: Props) {
  const [confirming, setConfirming] = useState(false);
  const unverified = job.matchState === "unverified";
  const level = matchLevel(job.score);
  const style = LEVEL_STYLES[level];
  const inAppDays = daysSince(new Date(job.firstSeenAt).getTime(), now);
  const postedDays = job.datePosted ? daysSince(new Date(`${job.datePosted}T12:00:00`).getTime(), now) : null;
  const titleId = `job-${job.id}-title`;

  return (
    <article aria-labelledby={titleId} className={`group relative flex flex-col rounded-2xl border border-l-4 bg-white p-4 shadow-sm transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${style.accent} ${selected ? "border-blue-400 ring-2 ring-blue-200" : "border-slate-200"}`}>
      <div className="flex items-start gap-3">
        {job.deletable
          ? <input type="checkbox" checked={selected} onChange={(e) => onSelect(job.id, e.target.checked)} aria-label={`${t("Seleccionar")}: ${job.position}`} className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-blue-600" />
          : <span className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-blue-700">{job.company}</p>
            {job.isFavorite && <span className="text-amber-500" aria-label={t("Favorita")}>★</span>}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[job.applicationStatus] ?? STATUS_TONE.not_applied}`}>{t(STATUS_LABELS[job.applicationStatus] ?? job.applicationStatus)}</span>
          </div>
          <h3 id={titleId} className="mt-1 text-lg font-semibold leading-snug tracking-tight text-slate-950">
            <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600">{job.position}</a>
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {job.location}{distance !== null ? ` · ≈ ${distance} km` : ""} · {job.workload ?? t("Pensum no indicado")}{job.contractType ? ` · ${job.contractType}` : ""}
          </p>
        </div>
        <MatchFlag score={job.score} t={t} unverified={unverified} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 pl-8 text-xs">
        <span title={new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }).format(new Date(job.firstSeenAt))} className={`rounded-full px-2.5 py-1 font-semibold ${inAppDays >= 7 ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"}`}>
          {t("En JobPilot desde")} {shortDate(job.firstSeenAt, locale)} · {ago(inAppDays, locale)}
        </span>
        {postedDays !== null && <span className={`rounded-full px-2.5 py-1 ${postedDays > 30 ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{t("Publicada")} {ago(postedDays, locale)}</span>}
        {job.workMode === "remote" && <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{t("Remoto")}</span>}
        {job.workMode === "hybrid" && <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{t("Híbrido")}</span>}
        {job.matchProfile && <span title={t("Perfil con el mejor encaje")} className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-700">{t("Perfil")}: {job.matchProfile}</span>}
        {job.area && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{t(job.area)}</span>}
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{job.sourceName}</span>
        {job.salary && <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">{job.salary}</span>}
      </div>

      {job.summary && <p className="mt-3 line-clamp-3 pl-8 text-sm leading-6 text-slate-600">{job.summary}</p>}
      {job.whyMatch && (
        <details className="mt-3 ml-8 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <summary className={`cursor-pointer font-semibold ${style.text}`}>{t("¿Por qué este encaje?")}</summary>
          <p className="mt-1">{job.whyMatch}</p>
        </details>
      )}
      {unverified && <VerifyFit job={job} t={t} pending={pending} onVerify={onVerify} />}
      {job.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 pl-8">
          {job.skills.slice(0, 6).map((skill) => <span key={skill} className="rounded-lg border border-slate-200 px-2 py-0.5 text-xs text-slate-600">{skill}</span>)}
        </div>
      )}

      <div className="flex-1" aria-hidden="true" />
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={pending} type="button" onClick={() => onFavorite(job)} aria-pressed={job.isFavorite} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{job.isFavorite ? t("★ Guardada") : t("☆ Guardar")}</button>
          <select aria-label={`${t("Estado")}: ${job.position}`} disabled={pending} value={job.applicationStatus} onChange={(e) => onStatus(job, e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
          {job.deletable && (confirming ? (
            <span className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2 py-1 text-sm text-red-800">
              {t("¿Eliminar?")}
              <button type="button" disabled={pending} onClick={() => { setConfirming(false); onDelete(job); }} className="rounded-lg bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-50">{t("Sí")}</button>
              <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-lg px-2 py-1 font-medium hover:bg-red-100">{t("No")}</button>
            </span>
          ) : (
            <button type="button" disabled={pending} onClick={() => setConfirming(true)} aria-label={`${t("Eliminar oferta")}: ${job.position}`} className="rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{t("Eliminar")}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {job.packageId
            ? <Link href={`/applications/package/${job.packageId}`} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800">{t("Ver candidatura")}</Link>
            : <button type="button" disabled={pending} onClick={() => onPrepare(job)} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">{preparing ? t("Preparando CV y carta…") : t("Preparar candidatura")}</button>}
          <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-blue-700">{t("Ver oferta ↗")}</a>
        </div>
      </div>
    </article>
  );
}

/**
 * «Verificar encaje»: the alert has no description, so the user pastes the posting text to get a real,
 * skill-based percentage. Shared catalogue jobs cannot be edited; the user opens the offer instead.
 */
function VerifyFit({ job, t, pending, onVerify }: { job: RadarJob; t: (key: string) => string; pending: boolean; onVerify: Props["onVerify"] }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldId = `verify-${job.id}`;
  if (!job.owned) {
    return <p className="mt-3 ml-8 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{t("Por verificar: el anuncio no lista habilidades suficientes. Ábrelo para comprobar los requisitos.")}</p>;
  }
  const submit = async () => {
    setBusy(true); setError("");
    const message = await onVerify(job, text);
    setBusy(false);
    if (message) { setError(message); return; }
    setOpen(false); setText("");
  };
  return (
    <div className="mt-3 ml-8 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs">{t("Sin habilidades suficientes en el anuncio: no damos un porcentaje inventado.")}</span>
          <button type="button" disabled={pending} onClick={() => setOpen(true)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50">{t("Verificar encaje")}</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-xs font-semibold text-slate-700">{t("Pega aquí el texto completo del anuncio (abre la oferta, selecciona todo y copia)")}</label>
          <textarea id={fieldId} value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={30000} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm outline-none ring-blue-500 focus:ring-2" />
          {error && <p role="alert" className="text-xs text-red-700">{t(error)}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || text.trim().length < 200} onClick={submit} className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? t("Comprobando…") : t("Calcular encaje")}</button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setError(""); }} className="rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-slate-200">{t("Cancelar")}</button>
            <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">{t("Abrir oferta ↗")}</a>
          </div>
        </div>
      )}
    </div>
  );
}
