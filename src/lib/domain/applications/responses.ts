import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { listMailConnections } from "@/lib/domain/mail-connections";
export async function loadResponses() {
 const userId = await requireUserId();
 const client = await createClient();
 const [events, preferences, connections] = await Promise.all([
  client.from("application_mail_events").select("id,job_id,kind,occurred_at,mailbox_email,sender,subject,body_text,web_url").eq("user_id",userId).order("occurred_at",{ascending:false}).limit(200),
  client.from("account_settings").select("mail_content_enabled").eq("user_id",userId).maybeSingle(),
  listMailConnections(),
 ]);
 if(events.error || preferences.error) throw new DomainError("No se pudieron cargar las respuestas.");
 const ids=[...new Set((events.data ?? []).map(row=>row.job_id))];
 const jobs=ids.length ? await client.from("jobs").select("id,position,company_id").in("id",ids) : {data:[],error:null};
 if(jobs.error) throw new DomainError("No se pudieron cargar las candidaturas.");
 const companyIds=[...new Set((jobs.data ?? []).map(job=>job.company_id))];
 const companies=companyIds.length ? await client.from("companies").select("id,name").in("id",companyIds) : {data:[],error:null};
 if(companies.error) throw new DomainError("No se pudieron cargar las empresas.");
 const jobMap=new Map((jobs.data ?? []).map(job=>[job.id,job]));
 const companyMap=new Map((companies.data ?? []).map(company=>[company.id,company.name]));
 return {
  enabled:preferences.data?.mail_content_enabled === true, connections,
  events:(events.data ?? []).map(row=>({...row,position:jobMap.get(row.job_id)?.position ?? "Candidatura",company:companyMap.get(jobMap.get(row.job_id)?.company_id) ?? "Empresa no indicada"})),
 };
}
export async function setResponseContentEnabled(enabled: boolean) {
 const userId=await requireUserId(); const client=await createClient();
 const {error}=await client.from("account_settings").upsert({user_id:userId,mail_content_enabled:enabled});
 if(error) throw new DomainError("No se pudo guardar la preferencia.");
}
