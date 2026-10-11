import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { microsoftConfig, refreshTokens } from "@/lib/integrations/microsoft/oauth";
import { messagesSince } from "@/lib/integrations/microsoft/graph";
import { detectSource } from "./email";
import { ingestAlertEmail } from "./inbound";

const FIRST_SYNC_LOOKBACK_MS = 3 * 24 * 3600 * 1000;
const LEASE_MS = 5 * 60 * 1000;
const KNOWN_ERRORS = new Set(["MS_CONSENT_REVOKED", "MS_TOKEN_REQUEST_FAILED", "MS_GRAPH_REQUEST_FAILED"]);

/** Binds a ciphertext to its owner and mailbox: a token copied to another row will not decrypt. */
export const tokenAad = (userId: string, account: string) => `mail:${userId}:${account}`;

interface ConnectionRow { id: string; user_id: string; account_email: string; refresh_token_enc: string; last_synced_at: string | null }

/**
 * Daily pull of job alerts from connected Outlook/Hotmail mailboxes (approved service-role use).
 * Only alert senders recognised by detectSource are processed; other mail is never stored.
 */
export async function syncMailConnections(options: { userId?: string } = {}) {
  let config;
  try { config = microsoftConfig(); } catch { return { skipped: true as const, reason: "NOT_CONFIGURED" }; }
  const admin = createAdminClient();
  let query = admin
    .from("mail_connections")
    .select("id,user_id,account_email,refresh_token_enc,last_synced_at")
    .eq("status", "active");
  // On-demand runs are scoped to the session user; the cron processes every active connection.
  if (options.userId) query = query.eq("user_id", options.userId);
  const { data, error } = await query.limit(20);
  if (error) throw new Error("MAIL_CONNECTIONS_UNAVAILABLE");

  const results = [];
  for (const row of (data ?? []) as ConnectionRow[]) {
    const aad = tokenAad(row.user_id, row.account_email);
    // Lease: cron and on-demand runs must never process the same mailbox concurrently.
    const leaseUntil = new Date(Date.now() + LEASE_MS).toISOString();
    const { data: claimed } = await admin.from("mail_connections").update({ sync_lease_until: leaseUntil })
      .eq("id", row.id).or(`sync_lease_until.is.null,sync_lease_until.lt.${new Date().toISOString()}`).select("id");
    if (!claimed?.length) { results.push({ id: row.id, error: "SYNC_IN_PROGRESS" }); continue; }
    try {
      const tokens = await refreshTokens(config, decryptSecret(row.refresh_token_enc, aad));
      // Persist the rotated refresh token before anything else can fail.
      await admin.from("mail_connections").update({ refresh_token_enc: encryptSecret(tokens.refreshToken, aad) }).eq("id", row.id);
      const since = row.last_synced_at ?? new Date(Date.now() - FIRST_SYNC_LOOKBACK_MS).toISOString();
      const messages = await messagesSince(tokens.accessToken, since);
      let cursor = since, alerts = 0, written = 0, failed = 0;
      for (const message of messages) {
        if (detectSource(message.from, "")) {
          alerts++;
          try {
            const result = await ingestAlertEmail({ messageId: message.internetMessageId, from: message.from, subject: message.subject, html: message.html, text: "", receivedAt: message.receivedAt || undefined }, row.user_id);
            if (!result.ignored) written += result.written;
          } catch { failed++; /* One malformed alert must not block the mailbox cursor. */ }
        }
        if (message.receivedAt > cursor) cursor = message.receivedAt;
      }
      await admin.from("mail_connections").update({ last_synced_at: cursor, last_error: failed ? "ALERT_PARSE_FAILED" : null, sync_lease_until: null }).eq("id", row.id);
      results.push({ id: row.id, scanned: messages.length, alerts, written, failed });
    } catch (cause) {
      const code = cause instanceof Error && KNOWN_ERRORS.has(cause.message) ? cause.message : "MAIL_SYNC_FAILED";
      console.error(JSON.stringify({ event: "mail_sync_failed", connection: row.id, code }));
      await admin.from("mail_connections").update({ status: code === "MS_CONSENT_REVOKED" ? "revoked" : "active", last_error: code, sync_lease_until: null }).eq("id", row.id);
      results.push({ id: row.id, error: code });
    }
  }
  return { skipped: false as const, connections: results };
}
