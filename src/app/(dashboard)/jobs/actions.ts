"use server";

import { revalidatePath } from "next/cache";

import { requireUserId } from "@/lib/domain/shared/auth-context";
import { createClient } from "@/lib/supabase/server";

const APPLICATION_STATUSES = new Set([
  "not_applied",
  "preparing",
  "applied",
  "interview",
  "rejected",
  "offer",
]);

export async function toggleFavorite(jobId: string, shouldFavorite: boolean) {
  const userId = await requireUserId();
  const supabase = await createClient();

  if (shouldFavorite) {
    const { error } = await supabase
      .from("favorites")
      .upsert({ user_id: userId, job_id: jobId }, { onConflict: "user_id,job_id" });
    if (error) throw new Error(`No se pudo guardar el favorito: ${error.message}`);
  } else {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("job_id", jobId);
    if (error) throw new Error(`No se pudo quitar el favorito: ${error.message}`);
  }

  revalidatePath("/jobs");
  revalidatePath("/applications");
}

export async function setApplicationStatus(jobId: string, status: string) {
  if (!APPLICATION_STATUSES.has(status)) throw new Error("Estado de candidatura no válido.");

  const userId = await requireUserId();
  const supabase = await createClient();
  const applicationDate = status === "applied" ? new Date().toISOString().slice(0, 10) : null;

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

  if (error) throw new Error(`No se pudo actualizar la candidatura: ${error.message}`);

  revalidatePath("/jobs");
  revalidatePath("/applications");
}
