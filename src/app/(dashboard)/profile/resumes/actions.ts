"use server";
import { revalidatePath } from "next/cache";
import { createCv,archiveCv } from "@/lib/domain/cvs";
import { actionOk,actionErrorFromUnknown } from "@/lib/domain/shared/action-result";
export async function generateCv(profileId:string) {
  try {const id=await createCv(profileId);revalidatePath("/profile/resumes");return actionOk(id);}
  catch(error){return actionErrorFromUnknown(error,"No se pudo generar el CV.");}
}
export async function removeCv(id:string) {
  try{await archiveCv(id);revalidatePath("/profile/resumes");return actionOk(null);}
  catch(error){return actionErrorFromUnknown(error,"No se pudo archivar el CV.");}
}
