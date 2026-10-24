"use server";
import { revalidatePath } from "next/cache";
import { updateApplicationDates,addApplicationNote,deleteApplicationNote,deleteOwnApplications } from "@/lib/domain/applications";
import { actionOk,actionErrorFromUnknown,type ActionResult } from "@/lib/domain/shared/action-result";
export async function saveDates(id:string,applicationDate:string,followUpDate:string) {
  try { await updateApplicationDates(id,{applicationDate:applicationDate||null,followUpDate:followUpDate||null}); revalidatePath("/applications"); revalidatePath("/jobs"); revalidatePath("/"); revalidatePath("/alerts"); return actionOk(null); }
  catch(error) {return actionErrorFromUnknown(error,"Revisa las fechas e inténtalo de nuevo.");}
}
export async function saveNote(jobId:string,body:string) {
  try {await addApplicationNote(jobId,body); revalidatePath("/applications"); return actionOk(null);}
  catch(error) {return actionErrorFromUnknown(error,"No se pudo guardar la nota.");}
}
export async function removeNote(id:string) {
  try {await deleteApplicationNote(id); revalidatePath("/applications"); return actionOk(null);}
  catch(error) {return actionErrorFromUnknown(error,"No se pudo eliminar la nota.");}
}
export async function deleteApplications(ids:string[]):Promise<ActionResult<{deleted:number}>> {
  try {const result=await deleteOwnApplications(ids); if(result.deleted){revalidatePath("/applications"); revalidatePath("/jobs"); revalidatePath("/");} return actionOk(result);}
  catch(error) {return actionErrorFromUnknown(error,"No se pudieron eliminar las candidaturas.");}
}
