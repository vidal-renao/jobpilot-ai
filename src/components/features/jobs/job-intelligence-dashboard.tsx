"use client";

import { useMemo, useState } from "react";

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
};

type Source = {
  slug: string;
  name: string;
  ingestion_mode: string;
  status: string;
  last_ingested_at: string | null;
};

type Props = { jobs: Job[]; sources: Source[] };

function relativeDate(value: string | null) {
  if (!value) return "Fecha de publicación no verificada";
  return new Intl.DateTimeFormat("es-CH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function detectedDate(value: string) {
  return new Intl.DateTimeFormat("es-CH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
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

export function JobIntelligenceDashboard({ jobs, sources }: Props) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [area, setArea] = useState("all");
  const [freshness, setFreshness] = useState("all");

  const areas = useMemo(() => Array.from(new Set(jobs.map(areaFor))).sort(), [jobs]);
  const sourceNames = useMemo(() => Array.from(new Set(jobs.map((j) => j.sourceName))).sort(), [jobs]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return jobs
      .filter((job) => {
        const haystack = `${job.position} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
        if (query && !haystack.includes(query.toLowerCase())) return false;
        if (source !== "all" && job.sourceName !== source) return false;
        if (area !== "all" && areaFor(job) !== area) return false;
        if (freshness !== "all") {
          const baseline = job.datePosted ? new Date(`${job.datePosted}T12:00:00`).getTime() : new Date(job.firstSeenAt).getTime();
          const ageDays = (now - baseline) / 86_400_000;
          if (freshness === "24h" && ageDays > 1) return false;
          if (freshness === "3d" && ageDays > 3) return false;
          if (freshness === "7d" && ageDays > 7) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ad = a.datePosted ? new Date(`${a.datePosted}T12:00:00`).getTime() : new Date(a.firstSeenAt).getTime();
        const bd = b.datePosted ? new Date(`${b.datePosted}T12:00:00`).getTime() : new Date(b.firstSeenAt).getTime();
        return bd - ad || (b.score ?? 0) - (a.score ?? 0);
      });
  }, [jobs, query, source, area, freshness]);

  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">JobPilot Intelligence Engine</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Ofertas recientes, verificadas y ordenadas por localidad</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Jobs.ch, Indeed, Job-Room, Ostjobs, Coople, recruiters y Hotmail convergen en un único pipeline. Cuando la publicación real no puede verificarse, mostramos la fecha de detección sin inventarla.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[430px]">
            <Metric value={jobs.length} label="Activas" />
            <Metric value={Math.max(...jobs.map((j) => j.score ?? 0), 0) + "%"} label="Mejor match" />
            <Metric value={sources.filter((s) => s.status === "active").length} label="Fuentes activas" />
            <Metric value={filtered.length} label="Visibles" />
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {sources.map((s) => (
          <div key={s.slug} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{s.name}</p>
                <p className="mt-1 text-xs text-slate-500">Ingesta: {s.ingestion_mode}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${s.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{s.status === "active" ? "Activo" : "Pendiente"}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar puesto, empresa, skill…" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-blue-500 transition focus:ring-2" />
        <select value={area} onChange={(e) => setArea(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las localidades</option>{areas.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las fuentes</option>{sourceNames.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={freshness} onChange={(e) => setFreshness(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">Todas las fechas</option><option value="24h">Últimas 24 h</option><option value="3d">Últimos 3 días</option><option value="7d">Última semana</option></select>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.map((job) => (
          <article key={job.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-blue-700">{job.company}</p>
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
              {job.salary && <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">{job.salary}</span>}
            </div>

            {job.summary && <p className="mt-4 text-sm leading-6 text-slate-600">{job.summary}</p>}
            {job.whyMatch && <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700"><span className="font-semibold text-slate-950">Por qué encaja: </span>{job.whyMatch}</div>}

            <div className="mt-4 flex flex-wrap gap-2">
              {job.skills.slice(0, 6).map((skill) => <span key={skill} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600">{skill}</span>)}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="text-xs text-slate-500">{job.recommendation ?? "Revisar"}{job.gaps.length ? ` · Gap: ${job.gaps.join(", ")}` : ""}</div>
              <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">Aplicar / ver oferta ↗</a>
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
