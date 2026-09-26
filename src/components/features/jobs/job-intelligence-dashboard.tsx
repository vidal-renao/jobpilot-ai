"use client";

import { useMemo, useState, useTransition } from "react";

import { setApplicationStatus, toggleFavorite } from "@/app/(dashboard)/jobs/actions";

type Job = {
  id: string;
  position: string;
  company: string;
  location: string;
  canton: string | null;
  contractType: string | null;
  workload: string | null;
  workModel: string | null;
  languages: string[];
  skills: string[];
  datePosted: string | null;
  firstSeenAt: string;
  salary: string | null;
  sourceName: string;
  directJobUrl: string;
  summary: string | null;
  score: number | null;
  recommendation: string | null;
  whyMatch: string | null;
  gaps: string[];
  isFavorite: boolean;
  applicationStatus: string;
  applicationDate: string | null;
};

type Source = {
  slug: string;
  name: string;
  ingestion_mode: string;
  status: string;
  last_ingested_at: string | null;
};

type LastRun = {
  started_at: string;
  completed_at: string | null;
  jobs_discovered: number;
  jobs_validated: number;
  jobs_active: number;
};

type Props = {
  timezone: string; jobSort: "recent" | "skills"; now: number; initialQuery?: string; jobs: Job[]; sources: Source[]; lastRun: LastRun | null };

const STATUS_LABELS: Record<string, string> = {
  not_applied: "Sin aplicar",
  preparing: "Preparando",
  applied: "Aplicado",
  interview: "Entrevista",
  rejected: "Rechazado",
  offer: "Oferta",
};

function relativeDate(value: string | null) {
  if (!value) return "No verificada";
  return new Intl.DateTimeFormat("es-CH", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function detectedDate(value: string) {
  return new Intl.DateTimeFormat("es-CH", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function dateTime(value: string | null, timezone: string) {
  if (!value) return "Nunca";
  return new Intl.DateTimeFormat("es-CH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}

function areaFor(job: Job) {
  const text = `${job.location} ${job.canton ?? ""}`.toLowerCase();
  if (text.includes("basel") || text.includes("allschwil") || text.includes("bl") || text.includes("bs")) return "Basel";
  if (text.includes("eschen") || text.includes("liechtenstein")) return "Liechtenstein";
  if (text.includes("wil") || text.includes("sg")) return "Ostschweiz";
  if (text.includes("zürich") || text.includes("zurich") || text.includes("zh")) return "Zürich";
  if (text.includes("renens") || text.includes("vd")) return "Romandie";
  if (text.includes("zentralschweiz") || text.includes("zug") || text.includes("risch")) return "Zentralschweiz";
  return "Otros";
}

export function JobIntelligenceDashboard({ jobs, sources, lastRun, timezone, jobSort, now, initialQuery = "" }: Props) {
  const [error, setError] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [source, setSource] = useState("all");
  const [area, setArea] = useState("all");
  const [freshness, setFreshness] = useState("all");
  const [workflow, setWorkflow] = useState("all");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<void>) => startTransition(async () => { setError(""); try { await action(); } catch { setError("No se pudo guardar el cambio. Inténtalo de nuevo."); } });

  const areas = useMemo(() => Array.from(new Set(jobs.map(areaFor))).sort(), [jobs]);
  const sourceNames = useMemo(() => Array.from(new Set(jobs.map((j) => j.sourceName))).sort(), [jobs]);

  const filtered = useMemo(() => {
    const snapshotTime = now;
    return jobs
      .filter((job) => {
        const haystack = `${job.position} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
        if (query && !haystack.includes(query.toLowerCase())) return false;
        if (source !== "all" && job.sourceName !== source) return false;
        if (area !== "all" && areaFor(job) !== area) return false;
        if (workflow !== "all" && job.applicationStatus !== workflow) return false;
        if (favoriteOnly && !job.isFavorite) return false;
        if (freshness !== "all") {
          const baseline = job.datePosted ? new Date(`${job.datePosted}T12:00:00`).getTime() : new Date(job.firstSeenAt).getTime();
          const ageDays = (snapshotTime - baseline) / 86_400_000;
          if (freshness === "24h" && ageDays > 1) return false;
          if (freshness === "3d" && ageDays > 3) return false;
          if (freshness === "7d" && ageDays > 7) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ad = a.datePosted ? new Date(`${a.datePosted}T12:00:00`).getTime() : new Date(a.firstSeenAt).getTime();
        const bd = b.datePosted ? new Date(`${b.datePosted}T12:00:00`).getTime() : new Date(b.firstSeenAt).getTime();
        const score = (b.score ?? -1) - (a.score ?? -1);
        return jobSort === "skills" ? score || bd - ad : bd - ad || score;
      });
  }, [jobs, query, source, area, freshness, workflow, favoriteOnly, now, jobSort]);

  const appliedCount = jobs.filter((j) => ["applied", "interview", "offer"].includes(j.applicationStatus)).length;
  const favoritesCount = jobs.filter((j) => j.isFavorite).length;

  return (
    <div className="flex flex-col gap-6">
      {error && <p role="alert" className="rounded border border-error p-3 text-error">{error}</p>}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">JobPilot Intelligence Engine · Live</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Tu radar diario de empleo</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Descubre, prioriza y mueve cada oportunidad por tu pipeline. Las fechas publicadas se muestran solo cuando están verificadas; el resto usa la primera detección.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[430px]">
            <Metric value={jobs.length} label="Activas" />
            <Metric value={jobs.some((j) => j.score !== null) ? Math.max(...jobs.map((j) => j.score ?? 0), 0) + "%" : "—"} label="Coincidencia de habilidades" />
            <Metric value={favoritesCount} label="Favoritas" />
            <Metric value={appliedCount} label="En proceso" />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-300">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">Última ingesta: {dateTime(lastRun?.completed_at ?? lastRun?.started_at ?? null, timezone)}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">Descubiertas: {lastRun?.jobs_discovered ?? 0}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">Validadas: {lastRun?.jobs_validated ?? 0}</span>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {sources.map((s) => (
          <div key={s.slug} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{s.name}</p>
                <p className="mt-1 text-xs text-slate-500">{s.ingestion_mode} · {dateTime(s.last_ingested_at, timezone)}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${s.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{s.status === "active" ? "Activo" : "Pendiente"}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3 xl:grid-cols-6">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar puesto, empresa, skill…" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-blue-500 transition focus:ring-2 md:col-span-2" />
        <select value={area} onChange={(e) => setArea(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las localidades</option>{areas.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las fuentes</option>{sourceNames.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={freshness} onChange={(e) => setFreshness(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las fechas</option><option value="24h">Últimas 24 h</option><option value="3d">Últimos 3 días</option><option value="7d">Última semana</option></select>
        <select value={workflow} onChange={(e) => setWorkflow(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todo el pipeline</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <button type="button" onClick={() => setFavoriteOnly((v) => !v)} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${favoriteOnly ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-700"}`}>{favoriteOnly ? "★ Solo favoritas" : "☆ Favoritas"}</button>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.map((job) => (
          <article key={job.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-blue-700">{job.company}</p>
                  {job.isFavorite && <span className="text-amber-500">★</span>}
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{job.position}</h2>
                <p className="mt-2 text-sm text-slate-500">{job.location} · {job.workload ?? "Pensum no indicado"} · {job.contractType ?? "Contrato no indicado"}</p>
              </div>
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-lg font-bold text-white">{job.score ?? "—"}%</div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">Publicada: {relativeDate(job.datePosted)}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">Detectada: {detectedDate(job.firstSeenAt)}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{areaFor(job)}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{job.sourceName}</span>
              <span className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-700">{STATUS_LABELS[job.applicationStatus] ?? job.applicationStatus}</span>
              {job.salary && <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">{job.salary}</span>}
            </div>

            {job.summary && <p className="mt-4 text-sm leading-6 text-slate-600">{job.summary}</p>}
            {job.whyMatch && <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700"><span className="font-semibold text-slate-950">Por qué encaja: </span>{job.whyMatch}</div>}

            <div className="mt-4 flex flex-wrap gap-2">
              {job.skills.slice(0, 6).map((skill) => <span key={skill} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600">{skill}</span>)}
            </div>

            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button disabled={pending} type="button" onClick={() => run(() => toggleFavorite(job.id, !job.isFavorite))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{job.isFavorite ? "★ Guardada" : "☆ Guardar"}</button>
                <select disabled={pending} value={job.applicationStatus} onChange={(e) => run(() => setApplicationStatus(job.id, e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">
                  {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-blue-700">Aplicar / ver oferta ↗</a>
            </div>
          </article>
        ))}
      </div>

      {!filtered.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No hay ofertas con estos filtros.</div>}
    </div>
  );
}

function Metric({ value, label }: { value: string | number; label: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3"><div className="text-2xl font-bold">{value}</div><div className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}
