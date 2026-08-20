import { cn } from "@/lib/utils/cn";

export interface IconProps {
  /** Material Symbols Outlined icon name, e.g. "dashboard", "work". */
  name: string;
  filled?: boolean;
  className?: string;
  "aria-hidden"?: boolean;
}

/** Thin wrapper around the Material Symbols Outlined icon font used
 * throughout the Stitch screens. See DESIGN_NORMALIZATION_PLAN.md §2. */
export function Icon({ name, filled = false, className, ...props }: IconProps) {
  return (
    <span
      className={cn("material-symbols-outlined", filled && "icon-filled", className)}
      {...props}
    >
      {name}
    </span>
  );
}
