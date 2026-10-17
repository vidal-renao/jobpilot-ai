/**
 * Visual band for a skill-coverage score (not a hiring probability).
 * green ≥ 80 · orange 50–79 · orange-red 30–49 · red < 30 · none when no score.
 */
export type MatchLevel = "high" | "medium" | "low" | "minimal" | "none";

export const MATCH_BANDS: { level: Exclude<MatchLevel, "none">; min: number; label: string }[] = [
  { level: "high", min: 80, label: "Encaje alto" },
  { level: "medium", min: 50, label: "Encaje medio" },
  { level: "low", min: 30, label: "Encaje bajo" },
  { level: "minimal", min: 0, label: "Encaje mínimo" },
];

export function matchLevel(score: number | null | undefined): MatchLevel {
  if (score === null || score === undefined || Number.isNaN(score)) return "none";
  return MATCH_BANDS.find((band) => score >= band.min)?.level ?? "minimal";
}

export function matchLabel(level: MatchLevel) {
  return MATCH_BANDS.find((band) => band.level === level)?.label ?? "Sin puntuación";
}
