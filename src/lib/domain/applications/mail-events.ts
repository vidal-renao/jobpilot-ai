import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
type SupabaseClient = ReturnType<typeof createAdminClient>;
import type { GraphMessage } from "@/lib/integrations/microsoft/graph";
import { detectMailEvent, EVENT_NOTE, matchApplication, nextStatus, type MailEventKind, type TrackedApplication } from "./mail-status";

/** Applications of one user with the company and link needed for matching (service role, scheduled sync only). */
export async function loadTrackedApplications(admin: SupabaseClient, userId: string): Promise<TrackedApplication[]> {
  const { data: apps, error } = await admin.from("applications").select("job_id,status").eq("user_id", userId).neq("status", "not_applied").limit(500);
  if (error) throw new Error("MAIL_APPLICATIONS_UNAVAILABLE");
  if (!apps?.length) return [];
  const { data: jobs, error: jobsError } = await admin.from("jobs").select("id,company_id,direct_job_url").in("id", apps.map((a) => a.job_id));
  if (jobsError) throw new Error("MAIL_APPLICATION_JOBS_UNAVAILABLE");
  const { data: companies, error: companiesError } = await admin.from("companies").select("id,name").in("id", [...new Set((jobs ?? []).map((j) => j.company_id))]);
  if (companiesError) throw new Error("MAIL_COMPANIES_UNAVAILABLE");
  const companyName = new Map((companies ?? []).map((c) => [c.id as string, c.name as string]));
  const jobById = new Map((jobs ?? []).map((j) => [j.id as string, j]));
  return apps.flatMap((app) => {
    const job = jobById.get(app.job_id as string);
    const company = job ? companyName.get(job.company_id as string) : undefined;
    if (!job || !company || company === "Empresa no indicada") return [];
    return [{ jobId: app.job_id as string, status: app.status as string, company, jobUrl: (job.direct_job_url as string) || null }];
  });
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

/** Stores the event once (by message id), adds a note and moves the status forward when appropriate. */
async function recordEvent(admin: SupabaseClient, userId: string, tracked: TrackedApplication[], jobId: string, kind: MailEventKind, message: GraphMessage) {
  const occurredAt = message.receivedAt || new Date().toISOString();
  const { data: inserted, error } = await admin.from("application_mail_events")
    .upsert({ user_id: userId, job_id: jobId, message_id: message.internetMessageId, kind, occurred_at: occurredAt }, { onConflict: "user_id,message_id", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error("MAIL_EVENT_WRITE_FAILED");
  if (!inserted?.length) return false;
  const day = iso(new Date(occurredAt));
  await admin.from("notes").insert({ user_id: userId, job_id: jobId, body: `${EVENT_NOTE[kind]} (${day})` });
  const application = tracked.find((item) => item.jobId === jobId);
  const status = application ? nextStatus(application.status, kind) : null;
  if (application && status) {
    const values: Record<string, string> = { status, updated_at: new Date().toISOString() };
    if (kind === "sent") {
      values.application_date = day;
      values.follow_up_date = iso(new Date(new Date(occurredAt).getTime() + 7 * 86_400_000));
    }
    await admin.from("applications").update(values).eq("user_id", userId).eq("job_id", jobId);
    application.status = status;
  }
  return true;
}

/** Detects application events in messages that already carry a body (daily sync). */
export async function processMailEvents(admin: SupabaseClient, userId: string, mailbox: string, messages: GraphMessage[], tracked: TrackedApplication[]) {
  let events = 0;
  for (const message of messages) {
    const event = detectMailEvent(message, mailbox, tracked);
    if (event && await recordEvent(admin, userId, tracked, event.jobId, event.kind, message)) events++;
  }
  return events;
}

/**
 * One-time look-back for replies to applications made before this feature existed: headers first,
 * then the body only for messages that match a tracked company (bounded).
 */
export async function backfillMailEvents(admin: SupabaseClient, userId: string, mailbox: string, headers: GraphMessage[], tracked: TrackedApplication[], fetchBody: (id: string) => Promise<string>) {
  const candidates = headers.filter((message) => {
    const fromMe = message.from.toLowerCase() === mailbox.toLowerCase();
    return matchApplication(message, tracked, fromMe ? "to" : "from") !== null;
  }).slice(0, 80);
  const withBodies: GraphMessage[] = [];
  for (const message of candidates) {
    withBodies.push({ ...message, html: await fetchBody(message.id) });
  }
  return processMailEvents(admin, userId, mailbox, withBodies, tracked);
}
