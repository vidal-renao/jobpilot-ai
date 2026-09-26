export interface NavItem {
  label: string;
  href: string;
  /** Material Symbols Outlined icon name. */
  icon: string;
}

/**
 * Canonical desktop sidebar navigation — approved product decision
 * (DESIGN_NORMALIZATION_PLAN.md §2, reconfirmed in the Phase 2A task).
 * One list, one order. No screen/route re-derives this.
 */
export const DESKTOP_NAV_PRIMARY: NavItem[] = [
  { label: "Dashboard", href: "/", icon: "dashboard" },
  { label: "Jobs", href: "/jobs", icon: "work" },
  { label: "Applications", href: "/applications", icon: "assignment" },
  { label: "Documents", href: "/documents", icon: "description" },
  { label: "Profile", href: "/profile", icon: "person" },
];

/** Footer section of the desktop sidebar — DESIGN_NORMALIZATION_PLAN.md §2. */
export const DESKTOP_NAV_FOOTER: NavItem[] = [
  { label: "Help", href: "/help", icon: "help" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

/**
 * Canonical mobile bottom tab bar — approved in the Phase 2A task,
 * superseding the earlier "same 5 items as desktop" draft in
 * DESIGN_NORMALIZATION_PLAN.md §3 (see that doc's changelog note).
 * Icons reuse the desktop vocabulary (DESIGN_NORMALIZATION_PLAN.md §3's own
 * "reuse only the icon vocabulary" principle) rather than copying the raw,
 * inconsistent icon choice (`business_center`/`send`) found in the Stitch
 * mobile mockup for Jobs/Applications.
 *
 * Documents, Help, and Settings are not top-level tabs on mobile (5-tab
 * limit) — they are reachable from the "More" tab, preserving full
 * functional parity per the approved mobile-parity product decision.
 */
export const MOBILE_NAV_TABS: NavItem[] = [
  { label: "Home", href: "/", icon: "dashboard" },
  { label: "Profile", href: "/profile", icon: "person" },
  { label: "Jobs", href: "/jobs", icon: "work" },
  { label: "Applications", href: "/applications", icon: "assignment" },
  { label: "More", href: "/more", icon: "more_horiz" },
];

/** Destinations reachable from the mobile "More" tab — functional-parity
 * items that don't fit in the 5-tab bar. */
export const MOBILE_MORE_ITEMS: NavItem[] = [
  { label: "Documents", href: "/documents", icon: "description" },
  { label: "Help", href: "/help", icon: "help" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

/**
 * Profile workspace sub-navigation — approved Profile sections
 * (CLAUDE.md "Canonical Product Decisions"). Personal Information is the
 * default landing page (`/profile`).
 */
export const PROFILE_NAV: NavItem[] = [
  { label: "Personal Information", href: "/profile", icon: "person" },
  { label: "Professional Profiles", href: "/profile/professional-profiles", icon: "badge" },
  { label: "Work Experience", href: "/profile/work-experience", icon: "work" },
  { label: "Skills", href: "/profile/skills", icon: "psychology" },
  { label: "Education", href: "/profile/education", icon: "school" },
  { label: "Certifications", href: "/profile/certifications", icon: "verified" },
  { label: "Languages", href: "/profile/languages", icon: "translate" },
  { label: "Fuentes del perfil", href: "/profile/sources", icon: "source" },
  { label: "CVs", href: "/profile/resumes", icon: "description" },
];

/** True if `pathname` should keep `item` visually active — sub-routes under
 * a section (e.g. /profile/work-experience) keep that section's tab active.
 * DESIGN_NORMALIZATION_PLAN.md §2 "Active state behavior". */
export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
