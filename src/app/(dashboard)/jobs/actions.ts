"use server";

import { z } from "zod";

import { revalidatePath } from "next/cache";

import { requireUserId } from "@/lib/domain/shared/auth-context";
import { createClient } from "@/lib/supabase/server";
import { deleteOwnJobs, restoreHiddenJobs, type BulkDeleteResult } from "@/lib/domain/jobs/delete";
import { enrichOwnJob, type EnrichResult } from "@/lib/domain/jobs/enrich";
import { actionErrorFromUnknown, actionOk, type ActionResult } from "@/lib/domain/shared/action-result";

const APPLICATION_STATUSES = new Set([
  "not_applied",
  "preparing",
  "applied",
  "interview",
  "rejected",
  "offer",
]);

export async function toggleFavorite(jobId: string, shouldFavorite: boolean) {
  z.uuid().parse(jobId);
  const userId = await requireUserId();
  const supabase = await createClient();

  if (shouldFavorite) {
    const { error } = await supabase
      .from("favorites")
      .upsert({ user_id: userId, job_id: jobId }, { onConflict: "user_id,job_id" });
    if (error) {
      console.error("Unable to save favorite", { code: error.code, message: error.message });
      throw new Error("No se pudo guardar el favorito. Inténtalo de nuevo.");
    }
  } else {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("job_id", jobId);
    if (error) {
      console.error("Unable to remove favorite", { code: error.code, message: error.message });
      throw new Error("No se pudo quitar el favorito. Inténtalo de nuevo.");
    }
  }

  revalidatePath("/jobs");
  revalidatePath("/applications");
}

export async function setApplicationStatus(jobId: string, status: string) {
  if (!APPLICATION_STATUSES.has(status)) throw new Error("Estado de candidatura no válido.");

  z.uuid().parse(jobId);
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data: existingApplication, error: lookupError } = await supabase
    .from("applications")
    .select("application_date")
    .eq("user_id", userId)
    .eq("job_id", jobId)
    .maybeSingle();

  if (lookupError) {
    console.error("Unable to read application before status update", {
      code: lookupError.code,
      message: lookupError.message,
    });
    throw new Error("No se pudo actualizar la candidatura. Inténtalo de nuevo.");
  }

  const applicationDate = existingApplication?.application_date ?? null;

  const { error } = await supabase
    .from("applications")
    .upsert(
      {
        user_id: userId,
        job_id: jobId,
        status,
        application_date: applicationDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,job_id" },
    );

  if (error) {
    console.error("Unable to update application status", {
      code: error.code,
      message: error.message,
    });
    throw new Error("No se pudo actualizar la candidatura. Inténtalo de nuevo.");
  }

  revalidatePath("/jobs");
  revalidatePath("/applications");
  revalidatePath("/");
  revalidatePath("/alerts");
}

/**
 * Deletes one or more jobs that belong only to this user (alert, pasted link, manual entry).
 * Shared catalogue jobs and jobs whose application was already sent are kept.
 */
export async function deleteJobs(jobIds: string[]): Promise<ActionResult<BulkDeleteResult>> {
  try {
    const result = await deleteOwnJobs(jobIds);
    if (result.deleted || result.hidden) { revalidatePath("/jobs"); revalidatePath("/applications"); revalidatePath("/"); }
    return actionOk(result);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudieron eliminar las ofertas."); }
}

/** Shows hidden jobs again on the caller's radar. */
export async function restoreJobs(jobIds: string[]): Promise<ActionResult<{ restored: number }>> {
  try {
    const result = await restoreHiddenJobs(jobIds);
    if (result.restored) { revalidatePath("/jobs"); revalidatePath("/"); }
    return actionOk(result);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudieron restaurar las ofertas."); }
}

/** «Verificar encaje»: enrich one of the user's own jobs from the pasted posting text. */
export async function enrichJob(jobId: string, text: string): Promise<ActionResult<EnrichResult>> {
  try {
    const result = await enrichOwnJob({ jobId, text });
    revalidatePath("/jobs");
    revalidatePath("/applications");
    return actionOk(result);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudo verificar la oferta."); }
}
