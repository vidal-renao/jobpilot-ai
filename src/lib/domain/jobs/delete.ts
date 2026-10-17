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

export interface BulkDeleteResult { deleted: number; keptSent: number; notOwned: number; failed: number }

/**
 * Deletes jobs that belong only to the caller (alerts, links, manual entries). Shared catalogue
 * jobs and jobs with a sent application are refused by `jobpilot.delete_user_job` and counted.
 */
export async function deleteOwnJobs(input: unknown): Promise<BulkDeleteResult> {
  const parsed = z.array(z.uuid()).min(1).max(MAX_BULK_DELETE).safeParse(input);
  if (!parsed.success) throw new DomainError("Selecciona entre 1 y 300 ofertas.", "validation_failed");
  await requireUserId();
  const client = await createClient();
  const ids = [...new Set(parsed.data)];
  const outcomes: DeleteOutcome[] = [];
  for (let start = 0; start < ids.length; start += CONCURRENCY) {
    const batch = ids.slice(start, start + CONCURRENCY);
    const results = await Promise.all(batch.map(async (id) => {
      const { error } = await client.rpc("delete_user_job", { p_job: id });
      return outcomeOf(error?.message);
    }));
    outcomes.push(...results);
  }
  const count = (value: DeleteOutcome) => outcomes.filter((outcome) => outcome === value).length;
  return { deleted: count("deleted"), keptSent: count("kept_sent"), notOwned: count("not_owned"), failed: count("failed") };
}
