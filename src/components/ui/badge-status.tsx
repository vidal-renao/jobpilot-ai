import { STATUS_COLOR, type ApplicationStatus } from "@/lib/design-tokens/theme";
import { cn } from "@/lib/utils/cn";

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Draft",
  in_progress: "In progress",
  success: "Success",
  rejected: "Rejected",
};

export interface StatusBadgeProps {
  status: ApplicationStatus;
  label?: string;
  className?: string;
}

/** Canonical status badge — DESIGN_NORMALIZATION_PLAN.md §8. Color is never
 * the sole signal: the label text is always rendered, not visually hidden. */
export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const colors = STATUS_COLOR[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-label-caps",
        colors.bg,
        colors.text,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 rounded-full", colors.dot)}
      />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}
