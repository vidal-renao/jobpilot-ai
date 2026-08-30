import { JobIntelligenceDashboard } from "@/components/features/jobs/job-intelligence-dashboard";
import { createClient } from "@/lib/supabase/server";

type Payload = {
  jobs: Array<{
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
  }>;
  sources: Array<{
    slug: string;
    name: string;
    ingestion_mode: string;
    status: string;
    last_ingested_at: string | null;
  }>;
  lastRun: {
    started_at: string;
    completed_at: string | null;
    jobs_discovered: number;
    jobs_validated: number;
    jobs_active: number;
    metadata: Record<string, unknown> | null;
  } | null;
};

const EMPTY: Payload = { jobs: [], sources: [], lastRun: null };

async function loadPayload(): Promise<Payload> {
  const supabase = await createClient();
  let result = await supabase.rpc("jobs_payload");

  if (result.error?.message.toLowerCase().includes("schema cache")) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    result = await supabase.rpc("jobs_payload");
  }

  if (result.error) {
    throw new Error(`Unable to load jobs: ${result.error.message}`);
  }

  return (result.data ?? EMPTY) as unknown as Payload;
}

export default async function JobsPage() {
  const payload = await loadPayload();
  return (
    <JobIntelligenceDashboard
      jobs={payload.jobs}
      sources={payload.sources}
      lastRun={payload.lastRun}
    />
  );
}
