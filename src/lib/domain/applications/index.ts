import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
export async function updateApplicationDates(id: string, input: {applicationDate: string | null; followUpDate: string | null}) {
  z.uuid().parse(id);
  const values=z.object({applicationDate:z.iso.date().nullable(),followUpDate:z.iso.date().nullable()}).parse(input);
  const userId=await requireUserId(); const client=await createClient();
  const {data,error}=await client.from("applications").update({application_date:values.applicationDate,follow_up_date:values.followUpDate}).eq("id",id).eq("user_id",userId).select("id").maybeSingle();
  if(error || !data) throw new DomainError("No se pudieron guardar las fechas.");
}
export async function addApplicationNote(jobId:string,body:string) {
  z.uuid().parse(jobId); const text=z.string().trim().min(1).max(4000).parse(body);
  const userId=await requireUserId(); const client=await createClient();
  const {data,error}=await client.from("applications").select("id").eq("user_id",userId).eq("job_id",jobId).maybeSingle();
  if(error || !data) throw new DomainError("Candidatura no disponible.");
  const result=await client.from("notes").insert({user_id:userId,job_id:jobId,body:text});
  if(result.error) throw new DomainError("No se pudo guardar la nota.");
}
export async function deleteApplicationNote(id:string) {
  z.uuid().parse(id); const userId=await requireUserId(); const client=await createClient();
  const {error}=await client.from("notes").delete().eq("id",id).eq("user_id",userId);
  if(error) throw new DomainError("No se pudo eliminar la nota.");
}
