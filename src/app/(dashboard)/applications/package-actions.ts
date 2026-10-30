"use server";
import { revalidatePath } from "next/cache";
import { correctJobIdentity } from "@/lib/domain/jobs/correct";
import { decidePackage, preparePackage, saveLetter, setPackageContact } from "@/lib/domain/applications/package";
import { actionErrorFromUnknown, actionOk, type ActionResult } from "@/lib/domain/shared/action-result";
import { sendApplicationEmail } from "@/lib/domain/applications/send";

const refresh = (id?: string) => {
  revalidatePath("/jobs"); revalidatePath("/applications"); revalidatePath("/applications/inbox"); revalidatePath("/");
  if (id) revalidatePath(`/applications/package/${id}`);
};

export async function prepareApplication(jobId: string): Promise<ActionResult<string>> {
  try { const id = await preparePackage(jobId); refresh(id); return actionOk(id); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo preparar la candidatura."); }
}

/** Batch preparation for the inbox (drafts only — nothing is ever sent). */
export async function prepareApplications(jobIds: string[]): Promise<ActionResult<{ prepared: number; failed: number }>> {
  let prepared = 0, failed = 0;
  for (const jobId of jobIds.slice(0, 5)) {
    try { await preparePackage(jobId); prepared++; } catch { failed++; }
  }
  refresh();
  return actionOk({ prepared, failed });
}

export async function rebuildApplication(jobId: string, options: { locale?: string; profileId?: string; resetLetter?: boolean }): Promise<ActionResult<string>> {
  try { const id = await preparePackage(jobId, options); refresh(id); return actionOk(id); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo regenerar la candidatura."); }
}

export async function updateLetter(id: string, letter: unknown): Promise<ActionResult<null>> {
  try { await saveLetter(id, letter); refresh(id); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo guardar la carta."); }
}

/** "sent" is only ever reached through this explicit user confirmation. */
export async function confirmApplicationSent(id: string): Promise<ActionResult<null>> {
  try { await decidePackage(id, "sent"); refresh(id); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo marcar como enviada."); }
}

export async function discardApplication(id: string): Promise<ActionResult<null>> {
  try { await decidePackage(id, "discarded"); refresh(id); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo descartar."); }
}

export async function restoreApplication(id: string): Promise<ActionResult<null>> {
  try { await decidePackage(id, "draft"); refresh(id); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo recuperar."); }
}

export async function updateContact(id: string, contact: { gender: "f" | "m" | "x"; name: string } | null): Promise<ActionResult<null>> {
  try { await setPackageContact(id, contact); refresh(id); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "Revisa el nombre de la persona de contacto."); }
}

/** Sends the reviewed application from the user's own mailbox (explicit confirmation in the UI). */
export async function sendApplication(id: string, input: { accountId: string; to: string; subject: string; body: string }): Promise<ActionResult<{ to: string; from: string }>> {
  try { const result = await sendApplicationEmail(id, input); refresh(id); return actionOk(result); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo enviar el correo."); }
}

export async function correctOffer(jobId: string, position: string, company: string): Promise<ActionResult<null>> {
 try { await correctJobIdentity(jobId,position,company); revalidatePath("/applications/package", "layout"); refresh(); return actionOk(null); }
 catch(error) { return actionErrorFromUnknown(error,"No se pudo corregir la oferta."); }
}
