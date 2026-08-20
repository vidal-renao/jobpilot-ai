import { cn } from "@/lib/utils/cn";

export interface SkeletonProps {
  className?: string;
  /** radius matching whatever it's standing in for — DESIGN_NORMALIZATION_PLAN.md §13 */
  shape?: "text" | "circle" | "card";
}

const SHAPE_CLASSES: Record<NonNullable<SkeletonProps["shape"]>, string> = {
  text: "rounded",
  circle: "rounded-full",
  card: "rounded-lg",
};

/** Loading primitive — never mixed with a spinner for the same loading
 * event (skeleton for content-shaped loads only). DESIGN_NORMALIZATION_PLAN.md §13. */
export function Skeleton({ className, shape = "text" }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse bg-surface-container-highest",
        SHAPE_CLASSES[shape],
        className,
      )}
    />
  );
}
