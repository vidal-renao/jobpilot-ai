import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/** Canonical section/card-level error state — DESIGN_NORMALIZATION_PLAN.md
 * §12. Every error state offers a next action, never a dead end. */
export function ErrorState({
  message,
  onRetry,
  retryLabel = "Retry",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border border-outline-variant p-6 text-center"
    >
      <Icon name="error" className="text-[24px] text-error" aria-hidden />
      <p className="text-body-md text-on-surface-variant">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
