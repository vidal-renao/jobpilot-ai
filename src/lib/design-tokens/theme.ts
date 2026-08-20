/**
 * Typed mirror of the design tokens defined in src/app/globals.css.
 * globals.css is the source of truth for Tailwind utility generation; this
 * file exists only for token values needed in JS/TS logic (status color
 * maps, JS-computed styles) — never re-derive a hex value here that isn't
 * also in globals.css. See DESIGN_NORMALIZATION_PLAN.md §9/§17.
 */

export const RADIUS = {
  sm: "4px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  full: "9999px",
} as const;

/** Tailwind's default 4px-base numeric spacing scale, mapped to the design
 * system's named tokens (DESIGN_NORMALIZATION_PLAN.md §9). Use the numeric
 * Tailwind utility (e.g. `p-4`) directly in components — this map is
 * reference documentation, not a set of custom utilities. */
export const SPACING_SCALE = {
  xs: { px: 4, tw: 1 },
  sm: { px: 8, tw: 2 },
  md: { px: 16, tw: 4 },
  lg: { px: 24, tw: 6 },
  xl: { px: 40, tw: 10 },
} as const;

export const LAYOUT = {
  sidebarWidthPx: 280,
  containerMaxPx: 1280,
  topBarHeightPx: 64,
  bottomTabBarHeightPx: 64,
} as const;

export const BREAKPOINT = {
  /** The only structural breakpoint that changes layout topology
   * (sidebar vs. bottom tab bar) — DESIGN_NORMALIZATION_PLAN.md §14. */
  structural: "lg",
} as const;

export type ApplicationStatus = "draft" | "in_progress" | "success" | "rejected";

/** Status → color-token map, locked from DESIGN_NORMALIZATION_PLAN.md §8. */
export const STATUS_COLOR: Record<
  ApplicationStatus,
  { bg: string; text: string; dot: string }
> = {
  draft: {
    bg: "bg-surface-variant",
    text: "text-on-surface",
    dot: "bg-on-surface-variant",
  },
  in_progress: {
    bg: "bg-secondary-container",
    text: "text-on-secondary-container",
    dot: "bg-on-secondary-container",
  },
  success: {
    bg: "bg-tertiary-container",
    text: "text-on-tertiary-container",
    dot: "bg-on-tertiary-container",
  },
  rejected: {
    bg: "bg-error-container",
    text: "text-on-error-container",
    dot: "bg-on-error-container",
  },
};

/** Match Score badge is a distinct component from status badges — always
 * green, per DESIGN_NORMALIZATION_PLAN.md §8. Not status-mapped. */
export const MATCH_SCORE_COLOR = {
  bg: "bg-tertiary-fixed/10",
  text: "text-on-tertiary-container",
} as const;
