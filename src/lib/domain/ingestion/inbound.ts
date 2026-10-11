import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { detectSource, parseAlertEmail } from "./email";
import type { InboundEmail } from "@/lib/validations/inbound-email";


/**
 * Secret-authenticated job-alert ingestion (approved service-role use, SECURITY.md §5).
 * Writes only the vacancy listing, private to `ownerId` (RLS); the email body is never stored.
 */
export async function ingestAlertEmail(email: InboundEmail, ownerId: string) {
  const source = detectSource(email.from, email.text);
  if (!source) return { ignored: true as const, reason: "UNKNOWN_SENDER" };
  const jobs = parseAlertEmail(email.html, source);
  const client = createAdminClient();
  const result = await client.rpc("ingest_email_jobs", {
    p_message_id: email.messageId,
    p_source: source,
    p_received_at: email.receivedAt ?? null,
    p_jobs: jobs,
    p_owner: ownerId,
  });
  if (result.error) throw new Error("INGESTION_WRITE_FAILED");
  return { ignored: false as const, source, parsed: jobs.length, written: result.data as number };
}
