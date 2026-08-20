import { type InputHTMLAttributes, forwardRef, useId } from "react";

import { cn } from "@/lib/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  errorText?: string;
}

/** Canonical single input language — DESIGN_NORMALIZATION_PLAN.md §6. The
 * underline-only variant seen in one Stitch screen is retired; this is the
 * only input component. */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    { label, helperText, errorText, required, id, className, ...props },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hasError = Boolean(errorText);

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label
            htmlFor={inputId}
            className="text-body-sm font-medium text-on-surface"
          >
            {label}
            {required && (
              <span className="text-error" aria-hidden="true">
                {" "}
                *
              </span>
            )}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={hasError || undefined}
          aria-describedby={
            hasError
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
          className={cn(
            "h-12 rounded-md border bg-surface-container-lowest px-4 text-body-md text-on-surface",
            "placeholder:text-on-surface-variant",
            "focus:outline-none focus:ring-2 focus:ring-secondary/50",
            hasError
              ? "border-error focus:border-error focus:ring-error/50"
              : "border-outline-variant focus:border-secondary",
            className,
          )}
          {...props}
        />
        {hasError ? (
          <p id={`${inputId}-error`} className="text-body-sm text-error">
            {errorText}
          </p>
        ) : helperText ? (
          <p
            id={`${inputId}-helper`}
            className="text-body-sm text-on-surface-variant"
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  },
);
Input.displayName = "Input";
