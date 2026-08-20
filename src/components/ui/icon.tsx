import { cn } from "@/lib/utils/cn";

/**
 * Unicode codepoints for every Material Symbols Outlined glyph the app uses.
 * Rendered directly (String.fromCodePoint) rather than relying on the
 * font's ligature substitution of the literal name (e.g. "dashboard").
 *
 * Found during Phase 2B production smoke testing: ligature substitution did
 * not reliably occur even after the font finished loading (confirmed via
 * document.fonts — the @font-face loaded, but the icon `<span>` still
 * rendered its literal text content, e.g. "dashboard", instead of the
 * glyph). Ligature-based icon fonts are a well-documented fragile pattern in
 * general (they silently degrade to literal words under font-loading
 * hiccups, ad-blockers, or copy/paste), so this is the codepoint-based
 * approach Google's own Material Symbols docs recommend for production.
 *
 * Source: google/material-design-icons codepoints file. Add an entry here
 * whenever a new icon name is introduced — see IconProps.name for the
 * fallback behavior if one is missing.
 */
const CODEPOINTS: Record<string, number> = {
  add: 0xe145,
  arrow_forward: 0xe5c8,
  assignment: 0xe85d,
  auto_awesome: 0xe65f,
  check: 0xe668,
  chevron_right: 0xe5cc,
  dashboard: 0xe871,
  description: 0xe873,
  equalizer: 0xe01d,
  error: 0xf8b6,
  expand_more: 0xe5cf,
  forum: 0xe8af,
  group: 0xea21,
  help: 0xe8fd,
  more_horiz: 0xe5d3,
  notifications: 0xe7f5,
  person: 0xf0d3,
  search: 0xef7a,
  settings: 0xe8b8,
  smart_toy: 0xf06c,
  work: 0xe943,
};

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
  const codepoint = CODEPOINTS[name];
  return (
    <span
      className={cn("material-symbols-outlined", filled && "icon-filled", className)}
      {...props}
    >
      {codepoint ? String.fromCodePoint(codepoint) : name}
    </span>
  );
}
