export interface NavItem {
  label: string;
  href: string;
  icon: string;
}

/** Shared candidate portal navigation; see docs/WORKSPACE_DESIGN.md. */
export const DESKTOP_NAV_PRIMARY: NavItem[] = [
  { label: "Mi espacio", href: "/", icon: "dashboard" },
  { label: "Buscar ofertas", href: "/jobs", icon: "work" },
  { label: "Candidaturas", href: "/applications", icon: "assignment" },
  { label: "Respuestas", href: "/responses", icon: "inbox" },
  { label: "Avisos", href: "/alerts", icon: "notifications" },
  { label: "Documentos", href: "/documents", icon: "description" },
  { label: "Mi perfil", href: "/profile", icon: "person" },
];

/** Sub-destinations shown nested in the mobile/tablet drawer under their section. */
export const NAV_CHILDREN: Record<string, NavItem[]> = {
  "/applications": [{ label: "Preparar candidatura", href: "/applications/inbox", icon: "inbox" }],
};

/** Account utilities in the header; retained export name for shared navigation. */
export const DESKTOP_NAV_FOOTER: NavItem[] = [
  { label: "Ayuda", href: "/help", icon: "help" },
  { label: "Ajustes", href: "/settings", icon: "settings" },
];

/** Five mobile tabs; secondary destinations remain reachable through Más. */
export const MOBILE_NAV_TABS: NavItem[] = [
  { label: "Inicio", href: "/", icon: "dashboard" },
  { label: "Mi perfil", href: "/profile", icon: "person" },
  { label: "Ofertas", href: "/jobs", icon: "work" },
  { label: "Candidaturas", href: "/applications", icon: "assignment" },
  { label: "Más", href: "/more", icon: "more_horiz" },
];

/** Destinations reachable from the mobile "More" tab — functional-parity
 * items that don't fit in the 5-tab bar. */
export const MOBILE_MORE_ITEMS: NavItem[] = [
  { label: "Respuestas", href: "/responses", icon: "inbox" },
  { label: "Avisos", href: "/alerts", icon: "notifications" },
  { label: "Documentos", href: "/documents", icon: "description" },
  { label: "Ayuda", href: "/help", icon: "help" },
  { label: "Ajustes", href: "/settings", icon: "settings" },
];

/**
 * Profile workspace sub-navigation — approved Profile sections
 * (CLAUDE.md "Canonical Product Decisions"). Personal Information is the
 * default landing page (`/profile`).
 */
export const PROFILE_NAV: NavItem[] = [
  { label: "Datos personales", href: "/profile", icon: "person" },
  { label: "Perfiles profesionales", href: "/profile/professional-profiles", icon: "badge" },
  { label: "Experiencia", href: "/profile/work-experience", icon: "work" },
  { label: "Habilidades", href: "/profile/skills", icon: "psychology" },
  { label: "Formación", href: "/profile/education", icon: "school" },
  { label: "Certificaciones", href: "/profile/certifications", icon: "verified" },
  { label: "Idiomas", href: "/profile/languages", icon: "translate" },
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
