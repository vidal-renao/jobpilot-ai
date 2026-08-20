import { type HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** "standard" = rounded-lg (12px, DESIGN_NORMALIZATION_PLAN.md §7 "md" level).
   * "large" = rounded-xl (16px), for dashboard/bento widgets and detail panels. */
  size?: "standard" | "large";
  interactive?: boolean;
}

/** Canonical card — DESIGN_NORMALIZATION_PLAN.md §7. */
export function Card({
  size = "standard",
  interactive = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "border border-outline-variant bg-surface-container-lowest",
        size === "standard" ? "rounded-lg p-4" : "rounded-xl p-6",
        interactive &&
          "transition-all hover:border-secondary/40 hover:shadow-[0_4px_6px_-1px_rgb(0_0_0_/_0.05),0_2px_4px_-2px_rgb(0_0_0_/_0.05)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mb-4 flex items-center justify-between border-b border-outline-variant pb-3",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("text-headline-md font-semibold text-on-surface", className)}
      {...props}
    >
      {children}
    </h3>
  );
}
