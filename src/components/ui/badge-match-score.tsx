import { MATCH_SCORE_COLOR } from "@/lib/design-tokens/theme";
import { cn } from "@/lib/utils/cn";

export interface MatchScoreBadgeProps {
  /** 0-100 */
  score: number;
  className?: string;
}

/** Canonical Match Score badge — distinct from status badges, always green,
 * always shows the numeric percentage in the mono-data font.
 * DESIGN_NORMALIZATION_PLAN.md §8. The badge itself carries no AI icon — the
 * surrounding section/card carries the AI-attribution cue once (inventory §5). */
export function MatchScoreBadge({ score, className }: MatchScoreBadgeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-mono-data font-medium",
        MATCH_SCORE_COLOR.bg,
        MATCH_SCORE_COLOR.text,
        className,
      )}
      aria-label={`${clamped}% match`}
    >
      {clamped}%
    </span>
  );
}
