/**
 * Free-text skill normalization per ADR-001 (docs/DATABASE.md §4) — no
 * global taxonomy in MVP. `normalizedName` powers dedup/matching;
 * `slug` is a stable, URL-safe key. Pure: shared by server code and the portfolio sync planner.
 */
export function normalizeSkillName(raw: string): {
  normalizedName: string;
  slug: string;
} {
  const normalizedName = raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#.-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const slug = normalizedName.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return { normalizedName, slug };
}
