import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { freshJobsFilter } from "@/lib/domain/jobs/freshness";

import { getTranslator, getLocale } from "@/lib/i18n/server";
import { getPersonalInfo } from "@/lib/domain/career-profile/personal-info";
import { calendarDate, followUpReminders } from "@/lib/domain/applications/reminders";
import { Icon } from "@/components/ui/icon";
import { getSettings } from "@/lib/domain/settings";
import { getActiveSkills, getActiveProfile } from "@/lib/domain/professional-profile/active";
import { profileMatch } from "@/lib/domain/matching/profile-match";
import Link from "next/link";

import { createClient } from "@/lib/supabase/server";

type Match = { job_id: string; match_score: number; recommendation: string; why_match: string };
type Job = { id: string; position: string; location: string; company_id: string; source_name: string; date_posted: string | null; first_seen_at: string; verified_url: string };
type Company = { id: string; name: string };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const t = await getTranslator();
  const locale=await getLocale();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Dynamic server request: use a single freshness cutoff.
  // eslint-disable-next-line react-hooks/purity
  const [
    { data: jobs, error: jobsError },
    { data: companies, error: companiesError },
    { data: sources, error: sourcesError },
    { data: runs, error: runsError },
    applicationsResult,
  ] = await Promise.all([
    fetchAllRows((from, to) => supabase.from("jobs").select("id,position,location,company_id,source_name,date_posted,first_seen_at,key_skills,verified_url").eq("status", "active").not("verified_url", "is", null).or(freshJobsFilter()).order("id").range(from, to)),
    supabase.from("companies").select("id,name"),
    supabase.from("source_registry").select("slug,name,status,last_ingested_at"),
    supabase.from("search_runs").select("started_at,completed_at,jobs_discovered,jobs_validated,jobs_active").order("started_at", { ascending: false }).limit(1),
    user ? supabase.from("applications").select("id,job_id,status,follow_up_date").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
  ]);

  const applications = applicationsResult.data ?? [];
  if ([companiesError, sourcesError, runsError, jobsError, applicationsResult.error].some(Boolean)) {
    throw new Error("No se pudieron cargar los datos. Intenta de nuevo.");
  }

  const [skills, settings, personal, {active}] = await Promise.all([getActiveSkills(), getSettings(), getPersonalInfo(), getActiveProfile()]);
  const reminders = followUpReminders(applications, calendarDate(new Date(), settings.timezone));
  const due = reminders.filter(item => item.timing !== "upcoming");
  const matches = (jobs ?? []).flatMap((job) => {
    const match = profileMatch({position:job.position,key_skills:job.key_skills ?? [],location:job.location},active,skills);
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
  const activeSources = (sources ?? []).filter((source) => source.status === "active" && source.slug === "greenhouse").length;
  const bestMatch = Math.max(...((matches as Match[] | null)?.map((match) => match.match_score) ?? []), 0);
  const lastRun = runs?.[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="mb-2 text-sm font-medium text-blue-700">{t("Mi espacio")}</p><h1 className="font-headline text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">{personal?.fullName ? `${t("Hola")}, ${personal.fullName}` : t("Bienvenido a JobPilot")}</h1><p className="mt-3 text-sm leading-6 text-slate-600">{t("Tu perfil, tus oportunidades y el siguiente paso de cada candidatura.")}</p></div>
        <Link href="/jobs" className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"><Icon name="search" className="text-[20px]" aria-hidden />{t("Buscar ofertas")}</Link>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t("Mis tareas")}</h2><Link href="/alerts" className="text-sm font-semibold text-blue-700 hover:underline">{t("Todos mis avisos →")}</Link></div>
        {due.length ? <ul className="mt-5 divide-y divide-slate-100">{due.slice(0, 5).map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium">{t("Revisar seguimiento:")}{jobMap.get(item.job_id)?.position ?? t("Candidatura")}</p><p className="mt-1 text-sm text-slate-500">{item.timing === "today" ? t("Programado para hoy") : t("Fecha de seguimiento pasada")}</p></div><Link href="/applications" className="text-sm font-semibold text-blue-700 hover:underline">{t("Revisar →")}</Link></li>)}</ul> : <div className="flex flex-col items-center gap-3 py-10 text-center"><span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Icon name="assignment" className="text-[32px]" aria-hidden /></span><h3 className="font-semibold">{t("No tienes seguimientos pendientes para hoy")}</h3><p className="max-w-lg text-sm leading-6 text-slate-500">{reminders.length ? `${reminders.length} · ${t("Seguimientos próximos en Avisos")}` : t("Cuando programes una fecha en Candidaturas, te mostraremos aquí los próximos pasos.")}</p></div>}
        <div className="grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 xl:grid-cols-4">
          {[{href:"/profile/professional-profiles",label:"Mis perfiles",text:"Elige cómo presentarte a cada oferta",icon:"badge"},{href:"/profile/resumes",label:"Mis CVs",text:"Prepara y descarga tus versiones",icon:"description"},{href:"/applications",label:"Mis candidaturas",text:"Actualiza estados, fechas y notas",icon:"assignment"},{href:"/applications/inbox",label:"Bandeja de candidaturas",text:"CV y carta en el idioma de cada oferta, listos para aprobar",icon:"auto_awesome"}].map(item => <Link key={item.href} href={item.href} className="group flex items-start gap-3 rounded-lg p-3 hover:bg-slate-50"><Icon name={item.icon} className="mt-1 text-[23px] text-blue-700" aria-hidden /><span><span className="block text-sm font-semibold group-hover:text-blue-700">{t(item.label)} →</span><span className="mt-1 block text-xs leading-5 text-slate-500">{t(item.text)}</span></span></Link>)}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric value={matches.length} label={t("Compatibles verificadas")} />
        <Metric value={matches.length ? `${bestMatch}%` : "—"} label={t("Coincidencia de habilidades")} />
        <Metric value={activeSources} label={t("Fuentes habilitadas")} />
        <Metric value={appliedCount} label={t("En proceso")} />
        <Metric value={interviewCount} label={t("Entrevistas")} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{t("Según tu perfil activo")}</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">{t("Ofertas para explorar")}</h2>
            </div>
            <Link href="/jobs" className="text-sm font-semibold text-blue-700 hover:underline">{t("Ver todas →")}</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {topMatches.map((item) => (
              <div key={item.job_id} className="flex items-center gap-4 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 font-bold text-white">{item.match_score}%</div>
                <div className="min-w-0 flex-1">
                  <a href={item.job.verified_url} target="_blank" rel="noreferrer" className="block truncate font-semibold text-blue-700 underline">{item.job.position} ↗</a>
                  <p className="mt-1 truncate text-sm text-slate-500">{item.company} · {item.job.location} · {item.job.source_name}</p>
                </div>
                <span className="hidden rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 sm:inline">{t(item.recommendation)}</span>
              </div>
            ))}
            {!topMatches.length && <p className="py-8 text-center text-sm text-slate-500">{t("Añade habilidades a tu perfil profesional para comparar las ofertas.")}</p>}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">{t("Actualización de ofertas")}</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-950">{t("Fuentes del catálogo")}</h2>
          <div className="mt-5 space-y-3">
            {(sources ?? []).filter(source=>source.slug === "greenhouse").map((source) => (
              <div key={source.slug} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{source.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{source.last_ingested_at ? formatDateTime(source.last_ingested_at, settings.timezone, locale) : t("Sin ingesta todavía")}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${source.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{source.status === "active" ? t("Habilitada") : t("Pendiente")}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-slate-950 p-4 text-white">
            <p className="text-xs uppercase tracking-wide text-slate-400">{t("Última recopilación")}</p>
            <p className="mt-1 text-sm font-semibold">{lastRun ? formatDateTime(lastRun.completed_at ?? lastRun.started_at, settings.timezone, locale) : t("Pendiente")}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <RunMetric value={lastRun?.jobs_discovered ?? 0} label={t("Nuevas")} />
              <RunMetric value={lastRun?.jobs_validated ?? 0} label={t("Validadas")} />
              <RunMetric value={lastRun?.jobs_active ?? jobs?.length ?? 0} label={t("Activas")} />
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

function formatDateTime(value: string, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}
