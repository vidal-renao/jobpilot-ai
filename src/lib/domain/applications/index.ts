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

export const MAX_APPLICATION_DELETE = 100;
/**
 * Removes the caller's own applications from the tracker (any status), together with the private notes
 * of those jobs. The job itself, its documents and any application package stay. RLS also restricts
 * both deletes to `user_id = auth.uid()`; the explicit filter is defence in depth, not the only guard.
 */
export async function deleteOwnApplications(input: unknown): Promise<{ deleted: number }> {
  const parsed = z.array(z.uuid()).min(1).max(MAX_APPLICATION_DELETE).safeParse(input);
  if (!parsed.success) throw new DomainError(`Selecciona entre 1 y ${MAX_APPLICATION_DELETE} candidaturas.`, "validation_failed");
  const userId = await requireUserId(); const client = await createClient();
  const ids = [...new Set(parsed.data)];
  const { data, error } = await client.from("applications").delete().eq("user_id", userId).in("id", ids).select("id,job_id");
  if (error) throw new DomainError("No se pudieron eliminar las candidaturas.");
  const jobIds = [...new Set((data ?? []).map((row) => row.job_id as string))];
  if (jobIds.length) {
    const notes = await client.from("notes").delete().eq("user_id", userId).in("job_id", jobIds);
    if (notes.error) throw new DomainError("Candidaturas eliminadas, pero no se pudieron borrar sus notas.");
  }
  return { deleted: data?.length ?? 0 };
}
