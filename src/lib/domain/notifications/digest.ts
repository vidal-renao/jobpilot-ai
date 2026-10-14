/** Phone notification content. Counts only: no company names, no personal data leave JobPilot. */
export interface DigestCounts { newJobs: number; followUps: number; replies: number }

export const TOPIC_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;

export function buildDigest(counts: DigestCounts): { title: string; message: string } | null {
  const parts: string[] = [];
  if (counts.newJobs > 0) parts.push(counts.newJobs === 1 ? "1 oferta nueva" : `${counts.newJobs} ofertas nuevas`);
  if (counts.replies > 0) parts.push(counts.replies === 1 ? "1 respuesta de empresa" : `${counts.replies} respuestas de empresas`);
  if (counts.followUps > 0) parts.push(counts.followUps === 1 ? "1 seguimiento pendiente" : `${counts.followUps} seguimientos pendientes`);
  if (!parts.length) return null;
  return { title: "JobPilot", message: parts.join(" · ") };
}

/** URL-safe random topic (the topic is the only secret protecting a ntfy subscription). */
export function newTopic(random: (bytes: number) => Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  return `jobpilot-${Array.from(random(24), (byte) => alphabet[byte & 63]).join("")}`;
}
