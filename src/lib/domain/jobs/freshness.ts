/** Feed jobs need fresh evidence (48 h); email alerts carry no closing date, so they stay 14 days from first sighting. */
export const FEED_FRESHNESS_MS = 48 * 3600 * 1000;
export const EMAIL_FRESHNESS_MS = 14 * 24 * 3600 * 1000;

export function freshJobsFilter(now = Date.now()) {
  const feed = new Date(now - FEED_FRESHNESS_MS).toISOString();
  const email = new Date(now - EMAIL_FRESHNESS_MS).toISOString();
  return `last_verified.gte."${feed}",and(verification_method.eq.email_alert,first_seen_at.gte."${email}")`;
}
