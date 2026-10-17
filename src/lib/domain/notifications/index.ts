import "server-only";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { buildDigest, newTopic, TOPIC_PATTERN, type DigestCounts } from "./digest";

const NTFY = "https://ntfy.sh";

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://jobpilot-ai-lake.vercel.app").replace(/\/+$/, "");
}

/** Sends one notification. The payload carries counts and a link to JobPilot only. */
export async function sendNtfy(topic: string, title: string, message: string, path = "/") {
  if (!TOPIC_PATTERN.test(topic)) throw new Error("INVALID_TOPIC");
  const response = await fetch(`${NTFY}/${topic}`, {
    method: "POST",
    body: message,
    headers: { Title: title, Tags: "briefcase", Click: `${appUrl()}${path}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("NTFY_FAILED");
}

// ── Session-scoped (Settings) ──

export async function getNotificationTopic(): Promise<string | null> {
  const userId = await requireUserId();
  const client = await createClient();
  const { data } = await client.from("account_settings").select("ntfy_topic").eq("user_id", userId).maybeSingle();
  return (data?.ntfy_topic as string | null) ?? null;
}

export async function enableNotifications(): Promise<string> {
  const userId = await requireUserId();
  const client = await createClient();
  const topic = newTopic((n) => randomBytes(n));
  const { error } = await client.from("account_settings").upsert({ user_id: userId, ntfy_topic: topic, notified_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new DomainError("No se pudieron activar los avisos.");
  return topic;
}

export async function disableNotifications() {
  const userId = await requireUserId();
  const client = await createClient();
  const { error } = await client.from("account_settings").update({ ntfy_topic: null }).eq("user_id", userId);
  if (error) throw new DomainError("No se pudieron desactivar los avisos.");
}

export async function sendTestNotification() {
  const topic = await getNotificationTopic();
  if (!topic) throw new DomainError("Activa primero los avisos.");
  try { await sendNtfy(topic, "JobPilot", "Avisos activados: aquí te llegarán las ofertas nuevas y las respuestas de las empresas."); }
  catch { throw new DomainError("No se pudo enviar el aviso de prueba."); }
}

// ── Scheduled (cron, service role: reads only counts per user who enabled notifications) ──

export async function notifyUsers(now = new Date()) {
  const admin = createAdminClient();
  const { data: users, error } = await admin.from("account_settings").select("user_id,ntfy_topic,notified_at,timezone").not("ntfy_topic", "is", null).limit(200);
  if (error) throw new Error("NOTIFY_SETTINGS_UNAVAILABLE");
  const results: { user: string; sent: boolean; error?: string }[] = [];
  for (const row of users ?? []) {
    const userId = row.user_id as string;
    const since = (row.notified_at as string | null) ?? new Date(now.getTime() - 86_400_000).toISOString();
    try {
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: (row.timezone as string) || "Europe/Zurich" }).format(now);
      const [jobs, followUps, replies] = await Promise.all([
        admin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").not("verified_url", "is", null)
          .or(`owner_user_id.is.null,owner_user_id.eq.${userId}`).not("verification_method", "in", "(user_link,user_manual)").gt("first_seen_at", since),
        admin.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["preparing", "applied", "interview"]).lte("follow_up_date", today),
        admin.from("application_mail_events").select("id", { count: "exact", head: true }).eq("user_id", userId).in("kind", ["received", "interview", "rejected"]).gt("created_at", since),
      ]);
      if (jobs.error || followUps.error || replies.error) throw new Error("NOTIFY_COUNTS_UNAVAILABLE");
      const counts: DigestCounts = { newJobs: jobs.count ?? 0, followUps: followUps.count ?? 0, replies: replies.count ?? 0 };
      const digest = buildDigest(counts);
      if (digest) await sendNtfy(row.ntfy_topic as string, digest.title, digest.message, counts.replies || counts.followUps ? "/applications" : "/jobs");
      const { error: checkpointError } = await admin.from("account_settings").update({ notified_at: now.toISOString() }).eq("user_id", userId);
      if (checkpointError) throw new Error("NOTIFY_CHECKPOINT_FAILED");
      results.push({ user: userId, sent: Boolean(digest) });
    } catch (cause) {
      results.push({ user: userId, sent: false, error: cause instanceof Error ? cause.message : "NOTIFY_FAILED" });
    }
  }
  return results;
}
