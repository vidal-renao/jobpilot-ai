import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { needsLinkReview } from "./mail-status";
import { listMailConnections } from "@/lib/domain/mail-connections";
export async function loadResponses() {
 const userId = await requireUserId();
 const client = await createClient();
 const [events, preferences, connections] = await Promise.all([
  client.from("application_mail_events").select("id,job_id,kind,occurred_at,mailbox_email,sender,subject,body_text,web_url,reviewed_at").eq("user_id",userId).order("occurred_at",{ascending:false}).limit(200),
  client.from("account_settings").select("mail_content_enabled").eq("user_id",userId).maybeSingle(),
  listMailConnections(),
 ]);
 if(events.error || preferences.error) throw new DomainError("No se pudieron cargar las respuestas.");
 const applications=await client.from("applications").select("job_id,status").eq("user_id",userId).limit(500);
 if(applications.error) throw new DomainError("No se pudieron cargar las candidaturas.");
 const ids=[...new Set([...(events.data ?? []).map(row=>row.job_id),...(applications.data ?? []).map(row=>row.job_id)])];
 const jobs=ids.length ? await client.from("jobs").select("id,position,company_id,direct_job_url").in("id",ids) : {data:[],error:null};
 if(jobs.error) throw new DomainError("No se pudieron cargar las candidaturas.");
 const companyIds=[...new Set((jobs.data ?? []).map(job=>job.company_id))];
 const companies=companyIds.length ? await client.from("companies").select("id,name").in("id",companyIds) : {data:[],error:null};
 if(companies.error) throw new DomainError("No se pudieron cargar las empresas.");
 const jobMap=new Map((jobs.data ?? []).map(job=>[job.id,job]));
 const companyMap=new Map((companies.data ?? []).map(company=>[company.id,company.name]));
 const tracked=(applications.data ?? []).flatMap(app=>{const job=jobMap.get(app.job_id);const company=job ? companyMap.get(job.company_id) : undefined;return job && company ? [{jobId:job.id,status:app.status,company,position:job.position,jobUrl:job.direct_job_url}] : [];});
 return {
  candidates:tracked.map(app=>({jobId:app.jobId,position:app.position,company:app.company})),
  enabled:preferences.data?.mail_content_enabled === true, connections,
  events:(events.data ?? []).map(row=>{
   const needsReview=needsLinkReview(row,tracked);
   return {...row,needsReview,position:jobMap.get(row.job_id)?.position ?? "Candidatura",company:companyMap.get(jobMap.get(row.job_id)?.company_id) ?? "Empresa no indicada"};
  }),
 };
}
export async function setResponseContentEnabled(enabled: boolean) {
 const userId=await requireUserId(); const client=await createClient();
 const {error}=await client.from("account_settings").upsert({user_id:userId,mail_content_enabled:enabled});
 if(error) throw new DomainError("No se pudo guardar la preferencia.");
}

export async function reviewResponseLink(eventId:string,jobId:string,kind:string) {
 await requireUserId();
 if(!["sent","received","interview","rejected"].includes(kind)) throw new DomainError("Tipo de respuesta no válido.","validation_failed");
 const client=await createClient();
 const {error}=await client.rpc("review_application_mail_event",{p_event:eventId,p_job:jobId,p_kind:kind});
 if(error) throw new DomainError("No se pudo confirmar la vinculación.");
}
