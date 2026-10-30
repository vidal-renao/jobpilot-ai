import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
type SupabaseClient = ReturnType<typeof createAdminClient>;
import { safeOutlookLink, type GraphMessage } from "@/lib/integrations/microsoft/graph";
import { mailText } from "./mail-content";
import { detectMailEvent, matchApplication, nextStatus, type MailEventKind, type TrackedApplication } from "./mail-status";

/** Applications of one user with the company and link needed for matching (service role, scheduled sync only). */
export async function loadTrackedApplications(admin: SupabaseClient, userId: string): Promise<TrackedApplication[]> {
  const { data: apps, error } = await admin.from("applications").select("job_id,status").eq("user_id", userId).neq("status", "not_applied").limit(500);
  if (error) throw new Error("MAIL_APPLICATIONS_UNAVAILABLE");
  if (!apps?.length) return [];
  const { data: jobs, error: jobsError } = await admin.from("jobs").select("id,company_id,direct_job_url,position").in("id", apps.map((a) => a.job_id));
  if (jobsError) throw new Error("MAIL_APPLICATION_JOBS_UNAVAILABLE");
  const { data: companies, error: companiesError } = await admin.from("companies").select("id,name").in("id", [...new Set((jobs ?? []).map((j) => j.company_id))]);
  if (companiesError) throw new Error("MAIL_COMPANIES_UNAVAILABLE");
  const companyName = new Map((companies ?? []).map((c) => [c.id as string, c.name as string]));
  const jobById = new Map((jobs ?? []).map((j) => [j.id as string, j]));
  return apps.flatMap((app) => {
    const job = jobById.get(app.job_id as string);
    const company = job ? companyName.get(job.company_id as string) : undefined;
    if (!job || !company || company === "Empresa no indicada") return [];
    return [{ jobId: app.job_id as string, status: app.status as string, company, position: job.position as string, jobUrl: (job.direct_job_url as string) || null }];
  });
}

/** The database records event, note and status in one transaction; retries are idempotent. */
async function recordEvent(admin: SupabaseClient, userId: string, mailbox: string, tracked: TrackedApplication[], jobId: string, kind: MailEventKind, message: GraphMessage) {
  const occurredAt = message.receivedAt || new Date().toISOString();
  const { data, error } = await admin.rpc("record_application_mail_event", {
    p_user: userId, p_job: jobId, p_message: message.internetMessageId,
    p_kind: kind, p_occurred: occurredAt, p_mailbox: mailbox.toLowerCase(),
    p_sender: message.from.slice(0,320), p_subject: message.subject.slice(0,1000),
    p_body: mailText(message.html), p_url: safeOutlookLink(message.webLink ?? ""),
  });
  if (error) throw new Error("MAIL_EVENT_WRITE_FAILED");
  const application = tracked.find(item => item.jobId === jobId);
  const status = application ? nextStatus(application.status, kind) : null;
  if (application && status && data === true) application.status = status;
  return data === true;
}

/** Detects application events in messages that already carry a body (daily sync). */
export async function processMailEvents(admin: SupabaseClient, userId: string, mailbox: string, messages: GraphMessage[], tracked: TrackedApplication[]) {
  let events = 0;
  for (const message of [...messages].sort((a,b)=>a.receivedAt.localeCompare(b.receivedAt))) {
    const event = detectMailEvent(message, mailbox, tracked);
    if (event && await recordEvent(admin, userId, mailbox, tracked, event.jobId, event.kind, message)) events++;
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
    return /bewerbung|application|candidatur|interview|einladung/i.test(message.subject)
      || matchApplication(message, tracked, fromMe ? "to" : "from") !== null
      || (!fromMe && tracked.some(application => matchApplication(message, [application], "from") !== null));
  }).slice(0, 80);
  const withBodies: GraphMessage[] = [];
  for (const message of candidates) {
    withBodies.push({ ...message, html: await fetchBody(message.id) });
  }
  return processMailEvents(admin, userId, mailbox, withBodies, tracked);
}
