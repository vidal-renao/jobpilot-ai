import { getSettings } from "@/lib/domain/settings";
import { getActiveSkills } from "@/lib/domain/professional-profile/active";
import { skillCoverage } from "@/lib/domain/matching/score";
import Link from "next/link";

import { createClient } from "@/lib/supabase/server";

type Match = { job_id: string; match_score: number; recommendation: string; why_match: string };
type Job = { id: string; position: string; location: string; company_id: string; source_name: string; date_posted: string | null; first_seen_at: string };
type Company = { id: string; name: string };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: jobs, error: jobsError },
    { data: companies, error: companiesError },
    { data: sources, error: sourcesError },
    { data: runs, error: runsError },
    applicationsResult,
  ] = await Promise.all([
    supabase.from("jobs").select("id,position,location,company_id,source_name,date_posted,first_seen_at,key_skills").eq("status", "active"),
    supabase.from("companies").select("id,name"),
    supabase.from("source_registry").select("slug,name,status,last_ingested_at"),
    supabase.from("search_runs").select("started_at,completed_at,jobs_discovered,jobs_validated,jobs_active").order("started_at", { ascending: false }).limit(1),
    user ? supabase.from("applications").select("status").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
  ]);

  const applications = applicationsResult.data ?? [];
  if ([companiesError, sourcesError, runsError, jobsError, applicationsResult.error].some(Boolean)) {
    throw new Error("No se pudieron cargar los datos. Intenta de nuevo.");
  }

  const [skills, settings] = await Promise.all([getActiveSkills(), getSettings()]);
  const matches = (jobs ?? []).flatMap((job) => {
    const match = skillCoverage(job.key_skills ?? [], skills);
    return match ? [{ job_id: job.id, ...match }] : [];
  }).sort((a, b) => b.match_score - a.match_score);
  const companyMap = new Map((companies as Company[] | null)?.map((company) => [company.id, company.name]) ?? []);
  const jobMap = new Map((jobs as Job[] | null)?.map((job) => [job.id, job]) ?? []);
  const topMatches = (matches as Match[] | null)?.slice(0, 5).flatMap((match) => {
    const job = jobMap.get(match.job_id);
    if (!job) return [];
    return [{ ...match, job, company: companyMap.get(job.company_id) ?? "Empresa no indicada" }];
  }) ?? [];

  const interviewCount = applications.filter((application) => application.status === "interview").length;
  const appliedCount = applications.filter((application) => ["applied", "interview", "offer"].includes(application.status)).length;
  const activeSources = (sources ?? []).filter((source) => source.status === "active").length;
  const bestMatch = Math.max(...((matches as Match[] | null)?.map((match) => match.match_score) ?? []), 0);
  const lastRun = runs?.[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">JobPilot Command Center</p>
        <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tu búsqueda de empleo, en movimiento</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Compara las habilidades de las ofertas con las de tu perfil profesional seleccionado. Tú controlas cada candidatura.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/jobs" className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500">Ver oportunidades</Link>
            <Link href="/applications" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Candidaturas</Link>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric value={jobs?.length ?? 0} label="Ofertas activas" />
        <Metric value={matches.length ? `${bestMatch}%` : "—"} label="Coincidencia de habilidades" />
        <Metric value={activeSources} label="Fuentes activas" />
        <Metric value={appliedCount} label="En proceso" />
        <Metric value={interviewCount} label="Entrevistas" />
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
              <div key={item.job_id} className="flex items-center gap-4 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 font-bold text-white">{item.match_score}%</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-950">{item.job.position}</p>
                  <p className="mt-1 truncate text-sm text-slate-500">{item.company} · {item.job.location} · {item.job.source_name}</p>
                </div>
                <span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 sm:inline">{item.recommendation}</span>
              </div>
            ))}
            {!topMatches.length && <p className="py-8 text-center text-sm text-slate-500">Añade habilidades a tu perfil profesional para comparar las ofertas.</p>}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Ingestion Health</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-950">Estado del sistema</h2>
          <div className="mt-5 space-y-3">
            {(sources ?? []).map((source) => (
              <div key={source.slug} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{source.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{source.last_ingested_at ? formatDateTime(source.last_ingested_at, settings.timezone) : "Sin ingesta todavía"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${source.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{source.status === "active" ? "Activo" : "Pendiente"}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-xs uppercase tracking-wide text-slate-400">Última recopilación</p>
            <p className="mt-1 text-sm font-semibold">{lastRun ? formatDateTime(lastRun.completed_at ?? lastRun.started_at, settings.timezone) : "Pendiente"}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <RunMetric value={lastRun?.jobs_discovered ?? 0} label="Nuevas" />
              <RunMetric value={lastRun?.jobs_validated ?? 0} label="Validadas" />
              <RunMetric value={lastRun?.jobs_active ?? jobs?.length ?? 0} label="Activas" />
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

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("es-CH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}
