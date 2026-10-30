"use server";
import { revalidatePath } from "next/cache";
import { setResponseContentEnabled } from "@/lib/domain/applications/responses";
import { actionOk, actionErrorFromUnknown } from "@/lib/domain/shared/action-result";
export async function enableResponseContent(enabled: boolean) {
 if(typeof enabled !== "boolean") throw new Error("Invalid preference");
 try { await setResponseContentEnabled(enabled); revalidatePath("/responses"); return actionOk(null); }
 catch(error) { return actionErrorFromUnknown(error,"No se pudo guardar la preferencia."); }
}
