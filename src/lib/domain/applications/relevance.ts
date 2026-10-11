import { roleGroup } from "@/lib/catalogue/roles";
import type { ApplicationCv } from "./cv-builder";

export type Family = "software" | "systems" | "general";

/** Vocabulary that ties a CV line to a kind of IT role, in the three document languages. */
export const FAMILY_WORDS: Record<Family, RegExp> = {
  software: /\b(apps?|web\w*|saas|software|plattform\w*|platform\w*|plataforma\w*|entwickl\w*|develop\w*|desarroll\w*|frontend|backend|fullstack|api\w*|rest|automati\w*|next\.?js|react\w*|typescript|javascript|node\.?js|tailwind\w*|framer|supabase|postgre\w*|sql|mysql|zod|claude|chatbots?|ocr|vercel|github|ci\/cd|pwa|ki|ia|ai|agent\w*|daten|data|datos)\b/i,
  systems: /\b(support\w*|soporte|helpdesk|help desk|service desk|benutzer\w*|users?|usuarios?|ticket\w*|incident\w*|incidencias?|active directory|microsoft 365|m365|exchange|outlook|teams|sharepoint|mfa|group policy|gpo|entra|intune|windows\w*|vmware|vsphere|hyper-v|virtuali\w*|linux|server\w*|servidor\w*|tcp\/ip|dns|dhcp|vlan|vpn|firewall|netzwerk\w*|network\w*|redes?|servicenow|jira|itil|itsm|sla|backup\w*|patch\w*|parches|hardware|drucker|printers?|impresoras?|peripher\w*|powershell|ccna|cisco|infrastru\w*|rechenzentr\w*|datacenters?|centros? de datos|monitor\w*|diagnos\w*|st[öo]rung\w*|fehlerbehebung|troubleshooting)\b/i,
  general: /$^/,
};

export interface Focus { family: Family; skills: string[] }

/** Kind of role from the job title (fallback: the profile's role) plus the ad's literal skills. */
export function jobFocus(position: string, jobSkills: string[], profileRole: string): Focus {
  const group = roleGroup(position) ?? roleGroup(profileRole);
  const family: Family = group === "software" || group === "ai" || group === "data" ? "software"
    : group && ["systems", "network", "cloud", "security"].includes(group) ? "systems" : "general";
  return { family, skills: jobSkills.map((skill) => skill.toLowerCase()).filter(Boolean) };
}

const mentionsSkill = (text: string, focus: Focus) => focus.skills.some((skill) => text.toLowerCase().includes(skill));
export const relevantTo = (text: string, focus: Focus) => mentionsSkill(text, focus) || FAMILY_WORDS[focus.family].test(text);
const isIt = (text: string) => FAMILY_WORDS.software.test(text) || FAMILY_WORDS.systems.test(text);
const firstYear = (period: string) => Number(period.match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);

/**
 * Keeps only what supports this application. Experiences: relevant ones with their relevant
 * achievements; other IT roles and recent non-IT work as a single line (no unexplained gaps);
 * older unrelated roles are left out. Skills, competencies and certifications: only relevant ones.
 * Education and languages always stay. Nothing is rewritten — lines are kept or dropped.
 */
export function focusCv(cv: ApplicationCv, focus: Focus, now = new Date()): { cv: ApplicationCv; omitted: string[] } {
  if (focus.family === "general") return { cv, omitted: [] };
  const omitted: string[] = [];
  const recentFrom = now.getFullYear() - 5;
  const experience = cv.experience.flatMap((entry) => {
    const text = `${entry.title} ${entry.bullets.join(" ")}`;
    if (relevantTo(text, focus)) {
      const bullets = entry.bullets.filter((bullet) => relevantTo(bullet, focus));
      return [{ ...entry, bullets: bullets.length ? bullets : entry.bullets.slice(0, 1) }];
    }
    if (isIt(text) || firstYear(entry.period) >= recentFrom) return [{ ...entry, bullets: [] }];
    omitted.push(`${entry.title} · ${entry.company}`);
    return [];
  });
  const knowledge = cv.knowledge.flatMap((group) => {
    const items = group.items.filter((item) => relevantTo(item, focus));
    if (!items.length) omitted.push(group.area);
    return items.length ? [{ ...group, items }] : [];
  });
  const certifications = cv.certifications.filter((c) => relevantTo(`${c.title} ${c.detail}`, focus));
  cv.certifications.filter((c) => !certifications.includes(c)).forEach((c) => omitted.push(c.title));
  const competencies = cv.competencies.filter((c) => relevantTo(c, focus));
  return {
    cv: { ...cv, experience, knowledge, certifications, competencies: competencies.length ? competencies : cv.competencies },
    omitted,
  };
}
