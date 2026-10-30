import { cleanJobLocation } from "@/lib/domain/jobs/quality";
import { ApplicationsTracker } from "@/components/features/applications/applications-tracker";
import { AddJobLink } from "@/components/features/jobs/add-job-link";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/domain/shared/auth-context";
import Link from "next/link";
import { getTranslator } from "@/lib/i18n/server";

type Company = { id: string; name: string };
type Job = { id: string; company_id: string; position: string; location: string; direct_job_url: string };

export const revalidate = 60;

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{application?: string}> }) {
  const focusJobId = (await searchParams).application;
  const supabase = await createClient();
  const user = await getSessionUser();

  if (!user) return <ApplicationsTracker items={[]} />;

  const [{ data: applications, error: applicationError }, { data: notes, error: notesError }] = await Promise.all([
    supabase
      .from("applications")
      .select("id,job_id,status,application_date,follow_up_date,created_at")
      .eq("user_id", user.id)
      .neq("status", "not_applied")
      .order("updated_at", { ascending: false }),
    supabase.from("notes").select("id,job_id,body").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  if (applicationError || notesError) throw new Error("No se pudieron cargar las candidaturas.");

  // Only the jobs/companies referenced by this user's applications: never an unbounded catalogue scan (PostgREST caps at 1000 rows).
  const jobIds = [...new Set((applications ?? []).map((application) => application.job_id))];
  const { data: jobs, error: jobError } = jobIds.length
    ? await supabase.from("jobs").select("id,company_id,position,location,direct_job_url").in("id", jobIds)
    : { data: [] as Job[], error: null };
  const companyIds = [...new Set(((jobs as Job[] | null) ?? []).map((job) => job.company_id))];
  const { data: companies, error: companyError } = companyIds.length
    ? await supabase.from("companies").select("id,name").in("id", companyIds)
    : { data: [] as Company[], error: null };
  if (jobError || companyError) throw new Error("No se pudieron cargar las candidaturas.");
  const jobMap = new Map((jobs as Job[] | null)?.map((job) => [job.id, job]) ?? []);
  const companyMap = new Map((companies as Company[] | null)?.map((company) => [company.id, company.name]) ?? []);

  const items = (applications ?? []).flatMap((application) => {
    const job = jobMap.get(application.job_id);
    if (!job) return [];
    return [{
      id: application.id,
      notes:(notes ?? []).filter(n=>n.job_id === application.job_id),
      jobId: application.job_id,
      position: job.position,
      company: companyMap.get(job.company_id) ?? "Empresa no indicada",
      location: cleanJobLocation(job.location),
      status: application.status,
      applicationDate: application.application_date,
      followUpDate: application.follow_up_date,
      directJobUrl: job.direct_job_url,
    }];
  });

  const t = await getTranslator();
  return <div className="flex flex-col gap-4">
    <Link href="/applications/inbox" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 hover:bg-blue-100"><span className="font-semibold">{t("Bandeja de candidaturas")}</span><span>{t("CV y carta en el idioma de cada oferta, listos para aprobar")} →</span></Link>
    <AddJobLink />
    <ApplicationsTracker items={items} focusJobId={focusJobId} />
  </div>;
}
