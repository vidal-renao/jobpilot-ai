import { plainText } from "@/lib/domain/ingestion/feed";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { freshJobsFilter } from "@/lib/domain/jobs/freshness";
import { getSettings } from "@/lib/domain/settings";
import { getActiveSkills, getActiveProfile } from "@/lib/domain/professional-profile/active";
import { profileMatch } from "@/lib/domain/matching/profile-match";
import { JobIntelligenceDashboard } from "@/components/features/jobs/job-intelligence-dashboard";
import { withTransientSupabaseRetry } from "@/lib/supabase/query-retry";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/domain/shared/auth-context";
import { placeOf, workModeOf, workloadMax } from "@/lib/catalogue/places";
import { ROLE_AREA_LABELS, roleGroup } from "@/lib/catalogue/roles";
import { getPersonalInfo } from "@/lib/domain/career-profile/personal-info";

type CompanyRow = { id: string; name: string };
type MatchRow = {
  job_id: string;
  match_score: number;
  recommendation: string;
  why_match: string;
  gaps: string[];
};
type ApplicationRow = { job_id: string; status: string };

const preview = (text: string | null) => (text && text.length > 240 ? `${text.slice(0, 240).replace(/\s+\S*$/, "")} …` : text);

export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const user = await getSessionUser();

  // Dynamic server request: use a single freshness cutoff.
   
  const [
    { data: jobsData, error: jobsError },
    { data: companies, error: companiesError },
    { data: sources, error: sourcesError },
    { data: favorites, error: favoritesError },
    { data: applications, error: applicationsError },
    { data: runs, error: runsError },
    { data: health, error: healthError },
    { data: packages, error: packagesError },
    skills, settings, { active }, person,
  ] = await Promise.all([
    withTransientSupabaseRetry(() => fetchAllRows((from, to) =>
      supabase
      .from("jobs")
      .select("id,company_id,position,location,contract_type,workload,work_model,key_skills,date_posted,first_seen_at,salary,source_name,description_summary,last_verified,verified_url,owner_user_id")
      .eq("status", "active")
      .not("verified_url", "is", null)
      .or(freshJobsFilter())
      .order("date_posted", { ascending: false, nullsFirst: false })
      .order("first_seen_at", { ascending: false })
      .order("id")
      .range(from, to),
    )),
    supabase.from("companies").select("id,name"),
    supabase.from("source_registry").select("slug,name,ingestion_mode,status,last_ingested_at").order("name"),
    user ? supabase.from("favorites").select("job_id").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    user ? supabase.from("applications").select("job_id,status").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    supabase.from("search_runs").select("started_at,completed_at,jobs_discovered,jobs_validated,jobs_active").order("started_at", { ascending: false }).limit(1),
    supabase.from("ingestion_state").select("status").in("source_key",["greenhouse","smartrecruiters"]),
    user ? supabase.from("application_packages").select("id,job_id,status").eq("user_id", user.id) : Promise.resolve({ data: [], error: null }),
    getActiveSkills(), getSettings(), getActiveProfile(), getPersonalInfo(),
  ]);

  if (jobsError) {
    throw new Error(`Unable to load jobs: ${jobsError.message}`);
  }

  if ([companiesError, sourcesError, runsError, healthError, favoritesError, applicationsError, packagesError].some(Boolean)) {
    throw new Error("No se pudieron cargar los datos. Intenta de nuevo.");
  }

  const matches = (jobsData ?? []).flatMap((job) => {
    const match = profileMatch({position:job.position,key_skills:job.key_skills ?? [],location:job.location},active,skills);
    return match ? [{ job_id: job.id, ...match }] : [];
  }).sort((a, b) => b.match_score - a.match_score);
  const companyMap = new Map((companies as CompanyRow[] | null)?.map((company) => [company.id, company.name]) ?? []);
  const matchMap = new Map((matches as MatchRow[] | null)?.map((match) => [match.job_id, match]) ?? []);
  const favoriteSet = new Set((favorites ?? []).map((favorite) => favorite.job_id));
  const packageMap = new Map((packages ?? []).map((pkg) => [pkg.job_id as string, { id: pkg.id as string, status: pkg.status as string }]));
  const applicationMap = new Map((applications as ApplicationRow[] | null)?.map((application) => [application.job_id, application]) ?? []);

  // All verified jobs go to the client; compatibility is a filter there (default: compatible only).
  const jobs = (jobsData ?? []).map((job) => {
    const match = matchMap.get(job.id);
    const application = applicationMap.get(job.id);
    return {
      id: job.id,
      position: job.position,
      company: companyMap.get(job.company_id) ?? "Empresa no indicada",
      location: job.location,
      contractType: job.contract_type,
      workload: job.workload,
      skills: job.key_skills ?? [],
      datePosted: job.date_posted,
      firstSeenAt: job.first_seen_at,
      salary: job.salary,
      sourceName: job.source_name,
      directJobUrl: job.verified_url,
      verifiedAt: job.last_verified,
      // Card preview only: the first ~240 characters keep the page light on phones.
      summary: preview(job.description_summary ? plainText(job.description_summary) : null),
      score: match?.match_score ?? null,
      recommendation: match?.recommendation ?? null,
      whyMatch: match?.why_match ?? null,
      isFavorite: favoriteSet.has(job.id),
      applicationStatus: application?.status ?? "not_applied",
      packageId: packageMap.get(job.id)?.id ?? null,
      // Private to this user (alert, link, manual) and not yet sent: the user may delete it.
      deletable: Boolean(user && job.owner_user_id === user.id) && !["applied", "interview", "rejected", "offer"].includes(application?.status ?? ""),
      area: ROLE_AREA_LABELS[roleGroup(job.position) ?? ""] ?? null,
      coords: (() => { const place = placeOf(job.location); return place ? { lat: place.lat, lon: place.lon } : null; })(),
      workMode: workModeOf(job.location, job.work_model),
      workloadMax: workloadMax(job.workload ?? job.position),
    };
  });

  // Dynamic Server Component: capture one request timestamp for stable hydration.
  // eslint-disable-next-line react-hooks/purity
  const requestTime = Date.now();
  return <JobIntelligenceDashboard homePlace={placeOf(person?.location)?.name ?? null} ingestionStatus={health?.length === 2 && health.every(source => source.status === "success") ? "success" : "pending"} profileName={active?.name ?? ""} matchingReady={Boolean(active && skills.length)} timezone={settings.timezone} jobSort={settings.job_sort} now={requestTime} key={`${active?.id ?? "none"}:${skills.length > 0}:${q ?? ""}`} initialQuery={q ?? ""} jobs={jobs} sources={sources ?? []} lastRun={runs?.[0] ?? null} />;
}
