import { ApplicationsTracker } from "@/components/features/applications/applications-tracker";
import { createClient } from "@/lib/supabase/server";

type Payload = {
  items: Array<{
    id: string;
    jobId: string;
    position: string;
    company: string;
    location: string;
    status: string;
    applicationDate: string | null;
    followUpDate: string | null;
    directJobUrl: string;
  }>;
};

async function loadPayload(): Promise<Payload> {
  const supabase = await createClient();
  let result = await supabase.rpc("applications_payload");

  if (result.error?.message.toLowerCase().includes("schema cache")) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    result = await supabase.rpc("applications_payload");
  }

  if (result.error) {
    throw new Error(`Unable to load applications: ${result.error.message}`);
  }

  return (result.data ?? { items: [] }) as unknown as Payload;
}

export default async function ApplicationsPage() {
  const payload = await loadPayload();
  return <ApplicationsTracker items={payload.items} />;
}
