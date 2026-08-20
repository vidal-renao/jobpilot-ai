import { type ButtonHTMLAttributes, forwardRef } from "react";

import { cn } from "@/lib/utils/cn";

/** Canonical button variants — DESIGN_NORMALIZATION_PLAN.md §5. No sixth
 * variant may be hand-rolled outside this component. */
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ai-action"
  | "destructive"
  | "ghost"
  | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:opacity-90",
  secondary:
    "bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low",
  "ai-action": "bg-secondary text-on-secondary hover:opacity-90",
  destructive: "bg-error text-on-error hover:opacity-90",
  ghost: "bg-transparent text-on-surface-variant hover:text-on-surface",
  icon: "bg-transparent text-on-surface-variant hover:bg-surface-container-high rounded-full",
};

const SIZE_CLASSES: Record<Exclude<ButtonVariant, "icon">, string> = {
  primary: "px-4 py-2 rounded-md",
  secondary: "px-4 py-2 rounded-md",
  "ai-action": "px-4 py-2 rounded-md",
  destructive: "px-4 py-2 rounded-md",
  ghost: "px-3 py-1.5 rounded-md",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = "primary", loading = false, disabled, className, children, ...props },
    ref,
  ) => {
    const isIcon = variant === "icon";

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center gap-2 text-body-md font-medium transition-colors",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:opacity-50",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50",
          VARIANT_CLASSES[variant],
          isIcon ? "h-10 w-10" : SIZE_CLASSES[variant],
          className,
        )}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
