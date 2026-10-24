import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";

export const MAX_BULK_DELETE = 300;
const CONCURRENCY = 8;

export type DeleteOutcome = "deleted" | "kept_sent" | "not_owned" | "failed";

/** Maps the RPC refusal to an outcome; the RPC (owner = auth.uid()) is the only authority. */
export function outcomeOf(message: string | undefined): DeleteOutcome {
  if (!message) return "deleted";
  if (message.includes("sent application")) return "kept_sent";
  if (message.includes("not found")) return "not_owned";
  return "failed";
}

/** `hidden`: jobs that cannot be deleted for everyone (shared catalogue, sent application) and were hidden for the caller only. */
export interface BulkDeleteResult { deleted: number; hidden: number; failed: number }

/**
 * «Eliminar» on the radar, for any job the caller sees. Own jobs not yet sent are deleted through
 * `jobpilot.delete_user_job` (owner = auth.uid()). Jobs the RPC refuses — shared catalogue rows and
 * jobs with a sent application — are hidden for the caller only (`jobpilot.hidden_jobs`, forced RLS),
 * so no other user is affected and the application history is kept. Hidden jobs can be restored.
 */
export async function deleteOwnJobs(input: unknown): Promise<BulkDeleteResult> {
  const parsed = z.array(z.uuid()).min(1).max(MAX_BULK_DELETE).safeParse(input);
  if (!parsed.success) throw new DomainError("Selecciona entre 1 y 300 ofertas.", "validation_failed");
  const userId = await requireUserId();
  const client = await createClient();
  const ids = [...new Set(parsed.data)];
  const outcomes: { id: string; outcome: DeleteOutcome }[] = [];
  for (let start = 0; start < ids.length; start += CONCURRENCY) {
    const batch = ids.slice(start, start + CONCURRENCY);
    const results = await Promise.all(batch.map(async (id) => {
      const { error } = await client.rpc("delete_user_job", { p_job: id });
      return { id, outcome: outcomeOf(error?.message) };
    }));
    outcomes.push(...results);
  }
  const toHide = outcomes.filter(({ outcome }) => outcome === "kept_sent" || outcome === "not_owned").map(({ id }) => id);
  let hidden = 0;
  if (toHide.length) {
    // RLS only accepts jobs visible to the caller; another user's private job is refused, never hidden.
    // Already hidden counts as hidden (idempotent); the insert is all-or-nothing.
    const { error } = await client.from("hidden_jobs")
      .upsert(toHide.map((jobId) => ({ user_id: userId, job_id: jobId })), { onConflict: "user_id,job_id", ignoreDuplicates: true });
    hidden = error ? 0 : toHide.length;
  }
  const deleted = outcomes.filter(({ outcome }) => outcome === "deleted").length;
  return { deleted, hidden, failed: ids.length - deleted - hidden };
}

/** Shows hidden jobs again on the caller's radar. */
export async function restoreHiddenJobs(input: unknown): Promise<{ restored: number }> {
  const parsed = z.array(z.uuid()).min(1).max(MAX_BULK_DELETE).safeParse(input);
  if (!parsed.success) throw new DomainError("Selecciona entre 1 y 300 ofertas.", "validation_failed");
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("hidden_jobs").delete().eq("user_id", userId).in("job_id", [...new Set(parsed.data)]).select("job_id");
  if (error) throw new DomainError("No se pudieron restaurar las ofertas.");
  return { restored: data?.length ?? 0 };
}
