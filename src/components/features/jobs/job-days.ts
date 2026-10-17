/** Calendar day (YYYY-MM-DD) in the user's time zone. */
export function dayKey(value: string | number, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

/** Whole days between two YYYY-MM-DD keys (b − a). */
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

export interface DayGroup<T> { key: string; daysAgo: number; items: T[] }

/** Groups items (already sorted) by the day they entered JobPilot; newest day first. */
export function groupByDay<T extends { firstSeenAt: string }>(items: T[], timezone: string, now: number): DayGroup<T>[] {
  const today = dayKey(now, timezone);
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = dayKey(item.firstSeenAt, timezone);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([key, list]) => ({ key, daysAgo: Math.max(0, daysBetween(key, today)), items: list }));
}
