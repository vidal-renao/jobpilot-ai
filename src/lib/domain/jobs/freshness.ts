/**
 * Feed jobs need fresh evidence (48 h); email alerts carry no closing date, so they stay 14 days from first
 * sighting. Jobs the user added by hand (link or pasted text) stay until the user removes them.
 */
export const FEED_FRESHNESS_MS = 48 * 3600 * 1000;
export const EMAIL_FRESHNESS_MS = 14 * 24 * 3600 * 1000;

export function freshJobsFilter(now = Date.now()) {
  const feed = new Date(now - FEED_FRESHNESS_MS).toISOString();
  const email = new Date(now - EMAIL_FRESHNESS_MS).toISOString();
  return `last_verified.gte."${feed}",and(verification_method.eq.email_alert,first_seen_at.gte."${email}"),verification_method.in.(user_link,user_manual)`;
}

/**
 * Radar rows in one PostgREST `or` expression: (a verified link, or one of the caller's own jobs — a pasted
 * posting may have no link; RLS limits owned rows to the caller) and fresh as defined above.
 */
export function radarJobsFilter(now = Date.now()) {
  return `and(or(verified_url.not.is.null,owner_user_id.not.is.null),or(${freshJobsFilter(now)}))`;
}

export type SourceKind = "email" | "own" | "catalogue";
/** Where a job came from: an e-mail alert, added by the user (link / pasted text / manual) or the shared catalogue. */
export function sourceKindOf(verificationMethod: string | null | undefined, owned: boolean): SourceKind {
  if (verificationMethod === "email_alert") return "email";
  if (owned) return "own";
  return "catalogue";
}
