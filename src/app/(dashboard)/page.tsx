import { applicationHref, isActiveApplication } from "@/lib/domain/applications/state";
import { uniqueVacancies } from "@/lib/domain/jobs/quality";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { radarJobsFilter } from "@/lib/domain/jobs/freshness";

import { getTranslator, getLocale } from "@/lib/i18n/server";
import { getPersonalInfo } from "@/lib/domain/career-profile/personal-info";
import { calendarDate, followUpReminders } from "@/lib/domain/applications/reminders";
import { Icon } from "@/components/ui/icon";
import { getSettings } from "@/lib/domain/settings";
import { getMatchCandidates } from "@/lib/domain/professional-profile/active";
import { bestProfileMatch } from "@/lib/domain/matching/profile-match";
import Link from "next/link";


import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/domain/shared/auth-context";

type Job = { id: string; position: string; location: string; company_id: string; source_name: string; date_posted: string | null; first_seen_at: string; verified_url: string };
type Company = { id: string; name: string };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const t = await getTranslator();
  const locale=await getLocale();
  const supabase = await createClient();
  const user = await getSessionUser();

  // Dynamic server request: use a single freshness cutoff.
   
  const [
    { data: jobs, error: jobsError },
    { data: companies, error: companiesError },
    { data: sources, error: sourcesError },
    { data: runs, error: runsError },
    applicationsResult,
    candidates, settings, personal, hiddenResult,
  ] = await Promise.all([
    fetchAllRows((from, to) => supabase.from("jobs").select("id,position,location,company_id,source_name,date_posted,first_seen_at,key_skills,verified_url").eq("status", "active").or(radarJobsFilter()).order("id").range(from, to)),
    supabase.from("companies").select("id,name"),
    supabase.from("source_registry").select("slug,name,status,last_ingested_at"),
    supabase.from("search_runs").select("started_at,completed_at,jobs_discovered,jobs_validated,jobs_active").order("started_at", { ascending: false }).limit(1),
    user ? supabase.from("applications").select("id,job_id,status,follow_up_date").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    getMatchCandidates(), getSettings(), getPersonalInfo(),
    user ? supabase.from("hidden_jobs").select("job_id").eq("user_id",user.id) : Promise.resolve({data:[],error:null}),
  ]);

  const applications = applicationsResult.data ?? [];
  if ([companiesError, sourcesError, runsError, jobsError, applicationsResult.error].some(Boolean)) {
    throw new Error("No se pudieron cargar los datos. Intenta de nuevo.");
  }

  const missingJobIds = [...new Set(applications.map(a => a.job_id))].filter(id => !(jobs ?? []).some(job => job.id === id));
  const extra = missingJobIds.length ? await supabase.from("jobs").select("id,position,location,company_id,source_name,date_posted,first_seen_at,verified_url").in("id", missingJobIds) : {data:[],error:null};
  if(extra.error) throw new Error("No se pudieron cargar tus seguimientos.");
  const hiddenIds=new Set((hiddenResult.error ? [] : hiddenResult.data ?? []).map(row=>row.job_id));
  const visibleJobs = uniqueVacancies((jobs ?? []).filter(job=>!hiddenIds.has(job.id)),new Set(applications.map(a=>a.job_id)));
  const reminders = followUpReminders(applications, calendarDate(new Date(), settings.timezone));
  const due = reminders.filter(item => item.timing !== "upcoming");
  const matches = visibleJobs.flatMap((job) => {
    const match = bestProfileMatch({position:job.position,key_skills:job.key_skills ?? [],location:job.location},candidates);
    return match ? [{ job_id: job.id, first_seen_at: job.first_seen_at, ...match }] : [];
  // Verified percentages first; «Por verificar» (no percentage) after them, newest first.
  }).sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1) || b.first_seen_at.localeCompare(a.first_seen_at));
  const companyMap = new Map((companies as Company[] | null)?.map((company) => [company.id, company.name]) ?? []);
  const jobMap = new Map([...(jobs as Job[] | null ?? []), ...(extra.data as Job[] | null ?? [])].map(job => [job.id, job]));
  const topMatches = matches.slice(0, 5).flatMap((match) => {
    const job = jobMap.get(match.job_id);
    if (!job) return [];
    return [{ ...match, job, company: companyMap.get(job.company_id) ?? "Empresa no indicada" }];
  }) ?? [];

  const interviewCount = applications.filter((application) => application.status === "interview").length;
  const appliedCount = applications.filter((application) => isActiveApplication(application.status)).length;
  const verified = matches.flatMap((match) => match.match_score === null ? [] : [match.match_score]);
  const bestMatch = verified.length ? Math.max(...verified) : null;
  const lastRun = runs?.[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-5">
        <div><p className="mb-2 text-sm font-medium text-blue-700">{t("Mi espacio")}</p><h1 className="font-headline text-2xl font-semibold tracking-tight text-slate-950 sm:text-4xl">{personal?.fullName ? `${t("Hola")}, ${personal.fullName}` : t("Bienvenido a JobPilot")}</h1><p className="mt-3 text-sm leading-6 text-slate-600">{t("Tu perfil, tus oportunidades y el siguiente paso de cada candidatura.")}</p></div>
        <Link href="/jobs" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 sm:rounded-md"><Icon name="search" className="text-[20px]" aria-hidden />{t("Buscar ofertas")}</Link>
      </section>

      <nav aria-label={t("Tu búsqueda paso a paso")} className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{href:"/jobs",label:"1. Busca ofertas"},{href:"/applications/inbox",label:"2. Prepara tu candidatura"},{href:"/applications",label:"3. Sigue tus candidaturas"},{href:"/responses",label:"4. Revisa las respuestas"}].map(step=><Link key={step.href} href={step.href} className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-blue-700 hover:bg-blue-50">{t(step.label)}</Link>)}</nav>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold sm:text-xl">{t("Mis tareas")}</h2><Link href="/alerts" className="text-sm font-semibold text-blue-700 hover:underline">{t("Todos mis avisos →")}</Link></div>
        {due.length ? <ul className="mt-5 divide-y divide-slate-100">{due.slice(0, 5).map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-medium">{t("Revisar seguimiento:")} {jobMap.get(item.job_id)?.position ?? t("Candidatura")}</p><p className="mt-1 text-sm text-slate-500">{item.timing === "today" ? t("Programado para hoy") : t("Fecha de seguimiento pasada")}</p></div><Link href={applicationHref(item.job_id)} className="text-sm font-semibold text-blue-700 hover:underline">{t("Revisar →")}</Link></li>)}</ul> : <div className="flex flex-col items-center gap-3 py-10 text-center"><span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Icon name="assignment" className="text-[32px]" aria-hidden /></span><h3 className="font-semibold">{t("No tienes seguimientos pendientes para hoy")}</h3><p className="max-w-lg text-sm leading-6 text-slate-500">{reminders.length ? `${reminders.length} · ${t("Seguimientos próximos en Avisos")}` : t("Cuando programes una fecha en Candidaturas, te mostraremos aquí los próximos pasos.")}</p></div>}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-5 sm:gap-3 xl:grid-cols-4">
          {[{href:"/profile/professional-profiles",label:"Mis perfiles",text:"Elige cómo presentarte a cada oferta",icon:"badge"},{href:"/profile/resumes",label:"Mis CVs",text:"Prepara y descarga tus versiones",icon:"description"},{href:"/applications",label:"Mis candidaturas",text:"Actualiza estados, fechas y notas",icon:"assignment"},{href:"/applications/inbox",label:"Bandeja de candidaturas",text:"CV y carta en el idioma de cada oferta, listos para aprobar",icon:"auto_awesome"}].map(item => <Link key={item.href} href={item.href} className="group flex flex-col gap-1 rounded-xl border border-slate-100 p-3 hover:border-blue-100 hover:bg-blue-50/40 sm:flex-row sm:items-start sm:gap-3 sm:border-transparent"><Icon name={item.icon} className="text-[22px] text-blue-700 sm:mt-1" aria-hidden /><span className="min-w-0"><span className="block text-sm font-semibold group-hover:text-blue-700">{t(item.label)}</span><span className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block">{t(item.text)}</span></span></Link>)}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        <Metric value={verified.length} label={t("Con encaje calculado")} />
        <Metric value={bestMatch === null ? "—" : `${bestMatch}%`} label={t("Coincidencia de habilidades")} />
        <Metric value={matches.length - verified.length} label={t("Pendientes de analizar")} />
        <Metric value={appliedCount} label={t("En proceso")} />
        <Metric value={interviewCount} label={t("Entrevistas")} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{t("Según tus perfiles profesionales")}</p>
              <h2 className="mt-1 text-xl font-semibold text-slate-950">{t("Ofertas para explorar")}</h2>
            </div>
            <Link href="/jobs" className="text-sm font-semibold text-blue-700 hover:underline">{t("Ver todas →")}</Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {topMatches.map((item) => (
              <div key={item.job_id} className="flex items-start gap-3 py-4 sm:items-center sm:gap-4">
                <div title={item.match_score === null ? t("Por verificar") : undefined} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold sm:h-12 sm:w-12 sm:text-base ${item.match_score === null ? "bg-slate-200 text-slate-600" : "bg-slate-950 text-white"}`}>{item.match_score === null ? "?" : `${item.match_score}%`}</div>
                <div className="min-w-0 flex-1">
                  <a href={item.job.verified_url} target="_blank" rel="noreferrer" className="line-clamp-2 font-semibold leading-snug text-slate-950 hover:text-blue-700">{item.job.position}<span aria-hidden className="ml-1 text-blue-700">↗</span></a>
                  <p className="mt-1 truncate text-sm text-slate-500">{item.company} · {item.job.location} · {item.profileName}</p>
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
  return <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"><div className="text-xl font-bold text-slate-950 sm:text-2xl">{value}</div><div className="mt-1 text-[11px] font-medium leading-4 text-slate-500 sm:text-xs">{label}</div></div>;
}

function RunMetric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl bg-white/5 p-2"><div className="font-bold">{value}</div><div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}

function formatDateTime(value: string, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}
