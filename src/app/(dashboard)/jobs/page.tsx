import { JobIntelligenceDashboard } from "@/components/features/jobs/job-intelligence-dashboard";
import { createClient } from "@/lib/supabase/server";

type CompanyRow = { id: string; name: string };
type MatchRow = {
  job_id: string;
  match_score: number;
  recommendation: string;
  why_match: string;
  gaps: string[];
};

export const revalidate = 300;

export default async function JobsPage() {
  const supabase = await createClient();

  const [{ data: jobsData, error: jobsError }, { data: companies }, { data: matches }, { data: sources }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id,company_id,position,location,canton,contract_type,workload,work_model,required_languages,key_skills,date_posted,first_seen_at,salary,source_name,direct_job_url,description_summary")
      .eq("status", "active")
      .order("date_posted", { ascending: false, nullsFirst: false })
      .order("first_seen_at", { ascending: false }),
    supabase.from("companies").select("id,name"),
    supabase.from("job_matches").select("job_id,match_score,recommendation,why_match,gaps"),
    supabase.from("source_registry").select("slug,name,ingestion_mode,status,last_ingested_at").order("name"),
  ]);

  if (jobsError) {
    throw new Error(`Unable to load jobs: ${jobsError.message}`);
  }

  const companyMap = new Map((companies as CompanyRow[] | null)?.map((company) => [company.id, company.name]) ?? []);
  const matchMap = new Map((matches as MatchRow[] | null)?.map((match) => [match.job_id, match]) ?? []);

  const jobs = (jobsData ?? []).map((job) => {
    const match = matchMap.get(job.id);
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
    };
  });

  return <JobIntelligenceDashboard jobs={jobs} sources={sources ?? []} />;
}
