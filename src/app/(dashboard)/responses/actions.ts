"use server";
import { revalidatePath } from "next/cache";
import { reviewResponseLink, setResponseContentEnabled } from "@/lib/domain/applications/responses";
import { actionOk, actionErrorFromUnknown, type ActionResult } from "@/lib/domain/shared/action-result";
export async function enableResponseContent(enabled: boolean) {
 if(typeof enabled !== "boolean") throw new Error("Invalid preference");
 try { await setResponseContentEnabled(enabled); revalidatePath("/responses"); return actionOk(null); }
 catch(error) { return actionErrorFromUnknown(error,"No se pudo guardar la preferencia."); }
}

export async function reviewReply(eventId:string,jobId:string,kind:string):Promise<ActionResult<null>>{
 try{await reviewResponseLink(eventId,jobId,kind);revalidatePath("/responses");revalidatePath("/applications");return actionOk(null);}
 catch(error){return actionErrorFromUnknown(error,"No se pudo confirmar la vinculación.");}
}
