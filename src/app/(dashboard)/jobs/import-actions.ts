"use server";
import { revalidatePath } from "next/cache";
import { previewJobFromText, previewJobFromUrl, recordExternalApplication, saveUserJob } from "@/lib/domain/jobs/import";
import { preparePackage } from "@/lib/domain/applications/package";
import { jobDraftSchema, type JobDraft } from "@/lib/domain/jobs/link-import";
import { actionErrorFromUnknown, actionOk, type ActionResult } from "@/lib/domain/shared/action-result";

const refresh = () => { revalidatePath("/jobs"); revalidatePath("/applications"); revalidatePath("/applications/inbox"); revalidatePath("/"); };

/** Reads the pasted link and returns an editable draft (never sends or stores anything). */
export async function previewLink(url: string): Promise<ActionResult<JobDraft>> {
  try { return actionOk(await previewJobFromUrl(url)); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo leer el enlace."); }
}

/** Reads the pasted text of a job page and returns an editable draft (nothing is stored). */
export async function previewText(text: string): Promise<ActionResult<JobDraft>> {
  try { return actionOk(await previewJobFromText(text)); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo leer el texto de la oferta."); }
}

export type SaveMode = { kind: "prepare" } | { kind: "record"; status: string; applicationDate: string | null };

/**
 * Saves the confirmed draft. "prepare" builds CV + letter (nothing is sent);
 * "record" registers an application already made outside JobPilot.
 */
export async function saveLinkedJob(draft: unknown, mode: SaveMode): Promise<ActionResult<{ packageId: string | null }>> {
  try {
    const { jobId } = await saveUserJob(draft);
    if (mode.kind === "prepare") {
      // Contact confirmed in the form (detected or typed) becomes the letter's salutation.
      const contact = jobDraftSchema.shape.contact.safeParse((draft as { contact?: unknown } | null)?.contact);
      const packageId = await preparePackage(jobId, { contact: contact.success ? contact.data ?? null : null });
      refresh();
      return actionOk({ packageId });
    }
    await recordExternalApplication(jobId, { status: mode.status, applicationDate: mode.applicationDate });
    refresh();
    return actionOk({ packageId: null });
  } catch (error) { return actionErrorFromUnknown(error, "No se pudo guardar la oferta."); }
}
