import { getSettings } from "@/lib/domain/settings";
import { getActiveSkills } from "@/lib/domain/professional-profile/active";
import { skillCoverage } from "@/lib/domain/matching/score";
import { JobIntelligenceDashboard } from "@/components/features/jobs/job-intelligence-dashboard";
import { withTransientSupabaseRetry } from "@/lib/supabase/query-retry";
import { createClient } from "@/lib/supabase/server";

type CompanyRow = { id: string; name: string };
type MatchRow = {
  job_id: string;
  match_score: number;
  recommendation: string;
  why_match: string;
  gaps: string[];
};
type ApplicationRow = { job_id: string; status: string; application_date: string | null };

export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: jobsData, error: jobsError },
    { data: companies, error: companiesError },
    { data: sources, error: sourcesError },
    { data: favorites, error: favoritesError },
    { data: applications, error: applicationsError },
    { data: runs, error: runsError },
  ] = await Promise.all([
    withTransientSupabaseRetry(() =>
      supabase
      .from("jobs")
      .select("id,company_id,position,location,canton,contract_type,workload,work_model,required_languages,key_skills,date_posted,first_seen_at,salary,source_name,direct_job_url,description_summary")
      .eq("status", "active")
      .order("date_posted", { ascending: false, nullsFirst: false })
      .order("first_seen_at", { ascending: false }),
    ),
    supabase.from("companies").select("id,name"),
    supabase.from("source_registry").select("slug,name,ingestion_mode,status,last_ingested_at").order("name"),
    user ? supabase.from("favorites").select("job_id").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    user ? supabase.from("applications").select("job_id,status,application_date").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    supabase.from("search_runs").select("started_at,completed_at,jobs_discovered,jobs_validated,jobs_active").order("started_at", { ascending: false }).limit(1),
  ]);

  if (jobsError) {
    throw new Error(`Unable to load jobs: ${jobsError.message}`);
  }

  if ([companiesError, sourcesError, runsError, favoritesError, applicationsError].some(Boolean)) {
    throw new Error("No se pudieron cargar los datos. Intenta de nuevo.");
  }

  const [skills, settings] = await Promise.all([getActiveSkills(), getSettings()]);
  const matches = (jobsData ?? []).flatMap((job) => {
    const match = skillCoverage(job.key_skills ?? [], skills);
    return match ? [{ job_id: job.id, ...match }] : [];
  }).sort((a, b) => b.match_score - a.match_score);
  const companyMap = new Map((companies as CompanyRow[] | null)?.map((company) => [company.id, company.name]) ?? []);
  const matchMap = new Map((matches as MatchRow[] | null)?.map((match) => [match.job_id, match]) ?? []);
  const favoriteSet = new Set((favorites ?? []).map((favorite) => favorite.job_id));
  const applicationMap = new Map((applications as ApplicationRow[] | null)?.map((application) => [application.job_id, application]) ?? []);

  const jobs = (jobsData ?? []).map((job) => {
    const match = matchMap.get(job.id);
    const application = applicationMap.get(job.id);
    return {
      id: job.id,
      position: job.position,
      company: companyMap.get(job.company_id) ?? "Empresa no indicada",
      location: job.location,
      canton: job.canton,
      contractType: job.contract_type,
      workload: job.workload,
      workModel: job.work_model,
      languages: job.required_languages ?? [],
      skills: job.key_skills ?? [],
      datePosted: job.date_posted,
      firstSeenAt: job.first_seen_at,
      salary: job.salary,
      sourceName: job.source_name,
      directJobUrl: job.direct_job_url,
      summary: job.description_summary,
      score: match?.match_score ?? null,
      recommendation: match?.recommendation ?? null,
      whyMatch: match?.why_match ?? null,
      gaps: match?.gaps ?? [],
      isFavorite: favoriteSet.has(job.id),
      applicationStatus: application?.status ?? "not_applied",
      applicationDate: application?.application_date ?? null,
    };
  });

  // Dynamic Server Component: capture one request timestamp for stable hydration.
  // eslint-disable-next-line react-hooks/purity
  const requestTime = Date.now();
  return <JobIntelligenceDashboard timezone={settings.timezone} jobSort={settings.job_sort} now={requestTime} key={q ?? ""} initialQuery={q ?? ""} jobs={jobs} sources={sources ?? []} lastRun={runs?.[0] ?? null} />;
}
