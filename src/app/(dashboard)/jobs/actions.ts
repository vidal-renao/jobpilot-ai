"use server";

import { z } from "zod";

import { revalidatePath } from "next/cache";

import { requireUserId } from "@/lib/domain/shared/auth-context";
import { createClient } from "@/lib/supabase/server";
import { DomainError } from "@/lib/domain/shared/errors";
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
 * Deletes a job that belongs only to this user (email alert, pasted link, manual entry). The RPC
 * refuses shared catalogue jobs and jobs whose application was already sent (history is kept).
 */
export async function deleteJob(jobId: string): Promise<ActionResult<null>> {
  try {
    z.uuid().parse(jobId);
    await requireUserId();
    const supabase = await createClient();
    const { error } = await supabase.rpc("delete_user_job", { p_job: jobId });
    if (error) {
      if (error.message.includes("sent application")) throw new DomainError("Esta oferta tiene una candidatura enviada: se conserva en tu historial.");
      if (error.message.includes("not found")) throw new DomainError("Solo puedes eliminar ofertas tuyas (alertas, enlaces o altas manuales).");
      throw new DomainError("No se pudo eliminar la oferta.");
    }
    revalidatePath("/jobs");
    revalidatePath("/applications");
    revalidatePath("/");
    return actionOk(null);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudo eliminar la oferta."); }
}
