"use client";
import { useState } from "react";
import Link from "next/link";
import { matchLevel } from "@/lib/domain/matching/level";
import type { WorkMode } from "@/lib/catalogue/places";
import type { SourceKind } from "@/lib/domain/jobs/freshness";
import { LEVEL_STYLES, MatchFlag } from "./match-flag";
import { cn } from "@/lib/utils/cn";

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
  /** e-mail alert, added by the user (link / pasted text) or shared catalogue. */
  sourceKind: SourceKind;
  /** Empty when a pasted posting had no link. */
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
  /** Own job not yet sent: «Eliminar» deletes it for real. */
  deletable: boolean;
  /** Signed-in user: any job can be removed from their radar (deleted when `deletable`, otherwise hidden for them only). */
  removable: boolean;
  /** Hidden by this user; shown only in the «Ocultas» view. */
  hidden: boolean;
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
  /** «Preparar candidatura» needs the posting text first: open the paste box with that reason. */
  askPosting?: boolean;
  /** List view: one compact row; the rest opens on demand. */
  compact?: boolean;
  onSelect: (id: string, value: boolean) => void;
  onFavorite: (job: RadarJob) => void;
  onStatus: (job: RadarJob, status: string) => void;
  onPrepare: (job: RadarJob) => void;
  onDelete: (job: RadarJob) => void;
  onRestore: (job: RadarJob) => void;
  onVerify: (job: RadarJob, text: string) => Promise<string | null>;
};

const shortDate = (value: string | number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(value));
const ago = (days: number, locale: string) => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day");
const daysSince = (value: number, now: number) => Math.max(0, Math.floor((now - value) / 86_400_000));
const SKILLS_SHOWN = 4;

export function JobCard({ job, t, locale, now, distance, selected, pending, preparing, askPosting = false, compact = false, onSelect, onFavorite, onStatus, onPrepare, onDelete, onRestore, onVerify }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // A compact row opens by itself when it needs the user's input (paste the posting).
  const open = !compact || expanded || askPosting;
  const unverified = job.matchState === "unverified";
  const level = matchLevel(job.score);
  const style = LEVEL_STYLES[level];
  const inAppDays = daysSince(new Date(job.firstSeenAt).getTime(), now);
  const postedDays = job.datePosted ? daysSince(new Date(`${job.datePosted}T12:00:00`).getTime(), now) : null;
  const titleId = `job-${job.id}-title`;
  const meta = [
    job.location + (distance !== null ? ` · ≈ ${distance} km` : ""),
    job.workload ?? t("Pensum no indicado"),
    job.workMode === "remote" ? t("Remoto") : job.workMode === "hybrid" ? t("Híbrido") : null,
    job.contractType,
  ].filter(Boolean);
  const extraSkills = job.skills.length - SKILLS_SHOWN;

  return (
    <article aria-labelledby={titleId} className={cn("group relative flex flex-col border-l-4 bg-white transition-shadow duration-200", compact ? "rounded-xl border px-3 py-2.5 shadow-none hover:bg-slate-50/60" : "rounded-2xl border p-4 shadow-sm hover:shadow-md sm:p-5", style.accent, selected ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200", job.hidden && "opacity-80")}>
      <div className="flex items-start gap-3">
        {job.removable
          ? <input type="checkbox" checked={selected} onChange={(e) => onSelect(job.id, e.target.checked)} aria-label={`${t("Seleccionar")}: ${job.position}`} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 accent-blue-600" />
          : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-slate-600">{job.company}</p>
            {job.isFavorite && <span className="text-amber-500" aria-label={t("Favorita")}>★</span>}
            {job.applicationStatus !== "not_applied" && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[job.applicationStatus] ?? STATUS_TONE.not_applied}`}>{t(STATUS_LABELS[job.applicationStatus] ?? job.applicationStatus)}</span>}
          </div>
          <h3 id={titleId} className={cn("mt-0.5 font-semibold leading-snug text-slate-950", compact ? "line-clamp-2 text-[15px]" : "text-base sm:text-lg")}>
            {job.directJobUrl
              ? <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600">{job.position}</a>
              : job.position}
          </h3>
          <p className={cn("text-slate-500", compact ? "mt-0.5 truncate text-xs" : "mt-1 text-[13px] leading-5")}>{meta.join(" · ")}</p>
          <p className={cn("mt-0.5 text-xs", inAppDays >= 7 ? "text-amber-700" : "text-slate-400")}>{t("En JobPilot")} {ago(inAppDays, locale)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <MatchFlag score={job.score} t={t} unverified={unverified} size="sm" />
          {compact && (
            <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={open} aria-controls={`job-${job.id}-more`}
              aria-label={`${t(open ? "Cerrar" : "Abrir")}: ${job.position}`}
              className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800">
              <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-4 w-4 transition-transform", open && "rotate-180")} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
            </button>
          )}
        </div>
      </div>

      {open && <div id={`job-${job.id}-more`} className="flex flex-1 flex-col">

      {job.summary && <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{job.summary}</p>}
      {job.skills.length > 0 && (
        <ul aria-label={t("Habilidades")} className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.slice(0, SKILLS_SHOWN).map((skill) => <li key={skill} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{skill}</li>)}
          {extraSkills > 0 && <li className="rounded-md px-1.5 py-0.5 text-xs text-slate-500">+{extraSkills}</li>}
        </ul>
      )}
      {(unverified || askPosting) && <VerifyFit key={askPosting ? "ask" : "idle"} job={job} t={t} pending={pending} onVerify={onVerify} forPrepare={askPosting} />}

      <details className="group/details mt-3 text-sm">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-xs font-semibold text-slate-500 hover:text-slate-800 [&::-webkit-details-marker]:hidden">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-open/details:rotate-90" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          {t("Detalles")}
        </summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
          {job.matchProfile && <Row term={t("Perfil")} value={job.matchProfile} />}
          {job.area && <Row term={t("Área profesional")} value={t(job.area)} />}
          <Row term={t("Fuente")} value={job.sourceName} />
          <Row term={t("En JobPilot desde")} value={new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(job.firstSeenAt))} />
          {postedDays !== null && <Row term={t("Publicada")} value={`${shortDate(`${job.datePosted}T12:00:00`, locale)} · ${ago(postedDays, locale)}`} />}
          {job.salary && <Row term={t("Salario")} value={job.salary} />}
          {job.whyMatch && <div className="sm:col-span-2"><dt className="font-semibold text-slate-700">{t("¿Por qué este encaje?")}</dt><dd className="mt-0.5">{job.whyMatch}</dd></div>}
        </dl>
      </details>

      <div className="flex-1" aria-hidden="true" />
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-1.5">
          <button disabled={pending} type="button" onClick={() => onFavorite(job)} aria-pressed={job.isFavorite} aria-label={t(job.isFavorite ? "Quitar de favoritas" : "Guardar en favoritas")} title={t(job.isFavorite ? "Quitar de favoritas" : "Guardar en favoritas")}
            className={cn("grid h-9 w-9 place-items-center rounded-full border text-base transition disabled:cursor-not-allowed disabled:opacity-50", job.isFavorite ? "border-amber-300 bg-amber-50 text-amber-600" : "border-slate-200 text-slate-500 hover:bg-slate-50")}>{job.isFavorite ? "★" : "☆"}</button>
          <select aria-label={`${t("Estado")}: ${job.position}`} disabled={pending} value={job.applicationStatus} onChange={(e) => onStatus(job, e.target.value)} className="h-9 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
          {job.hidden ? (
            <button type="button" disabled={pending} onClick={() => onRestore(job)} className="h-9 rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50">{t("Restaurar")}</button>
          ) : job.removable && (confirming ? (
            <span className="flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">
              {t(job.deletable ? "¿Eliminar?" : "¿Quitar de tu radar?")}
              <button type="button" disabled={pending} onClick={() => { setConfirming(false); onDelete(job); }} className="rounded-md bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-50">{t("Sí")}</button>
              <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-md px-2 py-1 font-medium hover:bg-red-100">{t("No")}</button>
            </span>
          ) : (
            <button type="button" disabled={pending} onClick={() => setConfirming(true)} aria-label={`${t("Eliminar oferta")}: ${job.position}`} title={t("Eliminar")}
              className="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
            </button>
          ))}
        </div>
        <div className="grid w-full grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 sm:ml-auto sm:flex sm:w-auto">
          {job.directJobUrl
            ? <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-semibold text-slate-800 transition hover:bg-slate-50">{t("Ver oferta ↗")}</a>
            : <span className="whitespace-nowrap rounded-lg border border-dashed border-slate-200 px-3 py-2 text-center text-xs text-slate-500">{t("Sin enlace")}</span>}
          {job.packageId
            ? <Link href={`/applications/package/${job.packageId}`} className="whitespace-nowrap rounded-lg bg-slate-950 px-3 py-2 text-center text-sm font-semibold text-white transition hover:bg-slate-800">{t("Ver candidatura")}</Link>
            : <button type="button" disabled={pending} onClick={() => onPrepare(job)} className="whitespace-nowrap rounded-lg bg-slate-950 px-3 py-2 text-center text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50">{preparing ? t("Preparando…") : t("Preparar candidatura")}</button>}
        </div>
      </div>
      </div>}
    </article>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return <div className="flex gap-1.5"><dt className="shrink-0 font-semibold text-slate-700">{term}:</dt><dd className="min-w-0">{value}</dd></div>;
}

/**
 * «Verificar encaje»: the alert has no description, so the user pastes the posting text to get a real,
 * skill-based percentage. Shared catalogue jobs cannot be edited; the user opens the offer instead.
 */
function VerifyFit({ job, t, pending, onVerify, forPrepare = false }: { job: RadarJob; t: (key: string) => string; pending: boolean; onVerify: Props["onVerify"]; forPrepare?: boolean }) {
  const [open, setOpen] = useState(forPrepare);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldId = `verify-${job.id}`;
  if (!job.owned) {
    return <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{t("Por verificar: el anuncio no lista habilidades suficientes. Ábrelo para comprobar los requisitos.")}</p>;
  }
  const submit = async () => {
    setBusy(true); setError("");
    const message = await onVerify(job, text);
    setBusy(false);
    if (message) { setError(message); return; }
    setOpen(false); setText("");
  };
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs">{t("Sin habilidades suficientes en el anuncio: no damos un porcentaje inventado.")}</span>
          <button type="button" disabled={pending} onClick={() => setOpen(true)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50">{t("Verificar encaje")}</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {forPrepare && <p role="status" className="text-xs font-medium text-blue-800">{t("La alerta solo trae el título y la ciudad. Pega el anuncio para que el CV y la carta respondan exactamente a lo que pide la empresa.")}</p>}
          <label htmlFor={fieldId} className="text-xs font-semibold text-slate-700">{t("Pega aquí el texto completo del anuncio (abre la oferta, selecciona todo y copia)")}</label>
          <textarea id={fieldId} value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={30000} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm outline-none ring-blue-500 focus:ring-2" />
          {error && <p role="alert" className="text-xs text-red-700">{t(error)}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || text.trim().length < 200} onClick={submit} className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? t("Comprobando…") : t(forPrepare ? "Preparar candidatura" : "Calcular encaje")}</button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setError(""); }} className="rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-slate-200">{t("Cancelar")}</button>
            {job.directJobUrl && <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">{t("Abrir oferta ↗")}</a>}
          </div>
        </div>
      )}
    </div>
  );
}
