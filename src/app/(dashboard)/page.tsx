import Link from "next/link";

import { createClient } from "@/lib/supabase/server";

type Payload = {
  activeJobs: number;
  bestMatch: number;
  activeSources: number;
  appliedCount: number;
  interviewCount: number;
  topMatches: Array<{
    jobId: string;
    matchScore: number;
    recommendation: string;
    whyMatch: string;
    position: string;
    location: string;
    sourceName: string;
    company: string;
  }>;
  sources: Array<{
    slug: string;
    name: string;
    status: string;
    lastIngestedAt: string | null;
  }>;
  lastRun: {
    startedAt: string;
    completedAt: string | null;
    jobsDiscovered: number;
    jobsValidated: number;
    jobsActive: number;
  } | null;
};

const EMPTY: Payload = {
  activeJobs: 0,
  bestMatch: 0,
  activeSources: 0,
  appliedCount: 0,
  interviewCount: 0,
  topMatches: [],
  sources: [],
  lastRun: null,
};

async function loadPayload(): Promise<Payload> {
  const supabase = await createClient();
  let result = await supabase.rpc("dashboard_payload");

  if (result.error?.message.toLowerCase().includes("schema cache")) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    result = await supabase.rpc("dashboard_payload");
  }

  if (result.error) {
    throw new Error(`Unable to load dashboard: ${result.error.message}`);
  }

  return (result.data ?? EMPTY) as unknown as Payload;
}

export default async function DashboardPage() {
  const payload = await loadPayload();
  const { topMatches, sources, lastRun } = payload;

  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">JobPilot Command Center</p>
        <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tu búsqueda de empleo, en movimiento</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Las fuentes alimentan Supabase, JobPilot prioriza las oportunidades y tú controlas el pipeline desde una sola aplicación.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/jobs" className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500">Ver oportunidades</Link>
            <Link href="/applications" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Candidaturas</Link>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric value={payload.activeJobs} label="Ofertas activas" />
        <Metric value={`${payload.bestMatch}%`} label="Mejor match" />
        <Metric value={payload.activeSources} label="Fuentes activas" />
        <Metric value={payload.appliedCount} label="En proceso" />
        <Metric value={payload.interviewCount} label="Entrevistas" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Priority Queue</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">Mejores oportunidades ahora</h2>
            </div>
            <Link href="/jobs" className="text-sm font-semibold text-blue-700 hover:underline">Ver todas →</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {topMatches.map((item) => (
              <div key={item.jobId} className="flex items-center gap-4 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 font-bold text-white">{item.matchScore}%</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-950">{item.position}</p>
                  <p className="mt-1 truncate text-sm text-slate-500">{item.company} · {item.location} · {item.sourceName}</p>
                </div>
                <span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 sm:inline">{item.recommendation}</span>
              </div>
            ))}
            {!topMatches.length && <p className="py-8 text-center text-sm text-slate-500">Aún no hay matches calculados.</p>}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Ingestion Health</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-950">Estado del sistema</h2>
          <div className="mt-5 space-y-3">
            {sources.map((source) => (
              <div key={source.slug} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{source.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{source.lastIngestedAt ? formatDateTime(source.lastIngestedAt) : "Sin ingesta todavía"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${source.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{source.status === "active" ? "Activo" : "Pendiente"}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-xs uppercase tracking-wide text-slate-400">Última recopilación</p>
            <p className="mt-1 text-sm font-semibold">{lastRun ? formatDateTime(lastRun.completedAt ?? lastRun.startedAt) : "Pendiente"}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <RunMetric value={lastRun?.jobsDiscovered ?? 0} label="Nuevas" />
              <RunMetric value={lastRun?.jobsValidated ?? 0} label="Validadas" />
              <RunMetric value={lastRun?.jobsActive ?? payload.activeJobs} label="Activas" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ value, label }: { value: string | number; label: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-2xl font-bold text-slate-950">{value}</div><div className="mt-1 text-xs font-medium text-slate-500">{label}</div></div>;
}

function RunMetric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl bg-white/5 p-2"><div className="font-bold">{value}</div><div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("es-CH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
