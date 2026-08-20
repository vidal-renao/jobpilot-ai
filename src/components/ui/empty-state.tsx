import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

export interface EmptyStateProps {
  icon: string;
  heading: string;
  body: string;
  action?: ReactNode;
}

/** Canonical empty state — DESIGN_NORMALIZATION_PLAN.md §11. Dashed border is
 * reserved exclusively for this "nothing here yet" affordance. */
export function EmptyState({ icon, heading, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-outline-variant p-10 text-center">
      <Icon name={icon} className="text-[32px] text-outline" aria-hidden />
      <h3 className="text-headline-md font-bold text-on-surface">{heading}</h3>
      <p className="max-w-sm text-body-md text-on-surface-variant">{body}</p>
      {action}
    </div>
  );
}
