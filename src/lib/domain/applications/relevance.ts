import { roleGroup } from "@/lib/catalogue/roles";
import type { ApplicationCv } from "./cv-builder";

export type Family = "ai" | "software" | "systems" | "general";

/** Vocabulary that ties a CV line to a kind of IT role, in the three document languages. */
export const FAMILY_WORDS: Record<Family, RegExp> = {
  software: /\b(apps?|web\w*|saas|software|plattform\w*|platform\w*|plataforma\w*|entwickl\w*|develop\w*|desarroll\w*|frontend|backend|fullstack|api\w*|rest|automati\w*|next\.?js|react\w*|typescript|javascript|node\.?js|tailwind\w*|framer|supabase|postgre\w*|sql|mysql|zod|claude|chatbots?|ocr|vercel|github|ci\/cd|pwa|ki|ia|ai|agent\w*|daten|data|datos)\b/i,
  systems: /\b(support\w*|soporte|helpdesk|help desk|service desk|benutzer\w*|users?|usuarios?|ticket\w*|incident\w*|incidencias?|active directory|microsoft 365|m365|exchange|outlook|teams|sharepoint|mfa|group policy|gpo|entra|intune|windows\w*|systemadmin\w*|systems? admin\w*|sysadmin\w*|administra\w* de sistemas|vmware|vsphere|hyper-v|virtuali\w*|linux|server\w*|servidor\w*|tcp\/ip|dns|dhcp|vlan|vpn|firewall|netzwerk\w*|network\w*|redes?|servicenow|jira|itil|itsm|sla|backup\w*|patch\w*|parches|hardware|drucker|printers?|impresoras?|peripher\w*|powershell|ccna|cisco|infrastru\w*|rechenzentr\w*|datacenters?|centros? de datos|monitor\w*|diagnos\w*|st[öo]rung\w*|fehlerbehebung|troubleshooting)\b/i,
  // AI roles: models, agents and automation plus the engineering that ships them (APIs, backend, data, delivery).
  ai: /\b(ki|ia|ai|artificial intelligence|künstliche intelligenz|inteligencia artificial|llms?|gpt\w*|claude|openai|anthropic|agent\w*|agenten\w*|chatbots?|automati\w*|workflow\w*|machine learning|ml|rag|prompt\w*|ocr|nlp|python|api\w*|rest|backend|node\.?js|typescript|supabase|postgre\w*|sql|zod|daten|data|datos|saas|plattform\w*|platform\w*|plataforma\w*|vercel|ci\/cd|github)\b/i,
  general: /$^/,
};
const AI_TERMS = /\b(ki|ai|ia|artificial intelligence|künstliche intelligenz|inteligencia artificial|machine learning|ml|llms?|genai|gen ai|agent\w*|prompt\w*|nlp|data scien\w*)\b/i;

/** Network and Windows/server administration: never part of an AI application unless the ad names it. */
const INFRA = /\b(netzwerk\w*|network\w*|redes?|vlan|vpn|tcp\/ip|dns|dhcp|firewall|ccna|cisco|windows\w*|active directory|group policy|gpo|systemadmin\w*|systems? admin\w*|sysadmin\w*|server\w*|servidor\w*|hardware|rechenzentr\w*|datacenters?)\b/i;

export interface Focus { family: Family; skills: string[] }

/** Kind of role from the job title (fallback: the profile's role) plus the ad's literal skills. */
export function jobFocus(position: string, jobSkills: string[], profileRole: string): Focus {
  const group = roleGroup(position) ?? roleGroup(profileRole);
  // AI in the title or among the ad's skills makes it an AI application, whatever the base role.
  const family: Family = group === "ai" || AI_TERMS.test(position) || jobSkills.some((skill) => AI_TERMS.test(skill)) ? "ai"
    : group === "software" || group === "data" ? "software"
    : group && ["systems", "network", "cloud", "security"].includes(group) ? "systems" : "general";
  return { family, skills: jobSkills.map((skill) => skill.toLowerCase()).filter(Boolean) };
}

const mentionsSkill = (text: string, focus: Focus) => focus.skills.some((skill) => text.toLowerCase().includes(skill));
/** Literal ad skill or the family's vocabulary. AI roles also count software work, as long as it is not systems/network content. */
export const relevantTo = (text: string, focus: Focus) =>
  mentionsSkill(text, focus) || FAMILY_WORDS[focus.family].test(text)
  || (focus.family === "ai" && FAMILY_WORDS.software.test(text) && !INFRA.test(text));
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
    // AI applications show other IT roles only when recent (one line, no gap); older ones are left out.
    if ((isIt(text) && focus.family !== "ai") || firstYear(entry.period) >= recentFrom) return [{ ...entry, bullets: [] }];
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
  // Software engineering is part of AI work; for both, only systems/network content counts as another field.
  const otherFamilies: Family[] = focus.family === "systems" ? ["software", "ai"] : ["systems"];
  const offTopic = (text: string) => !relevantTo(text, focus) && otherFamilies.some((f) => FAMILY_WORDS[f].test(text));
  // Subtitle "Webentwicklung · KI · Systemadministration": drop items of another field.
  const subtitle = cv.person.subtitle.split(" · ").filter((item) => !offTopic(item)).join(" · ");
  // Summary (AI/software roles): drop dash-separated clauses and whole sentences that are only about systems/networks.
  // A sentence whose first clause is off-topic goes entirely: what follows would be a fragment ("und kümmere mich …").
  const summary = focus.family === "systems" ? cv.person.summary : cv.person.summary.split(/(?<=[.!?])\s+/).map((sentence) => {
    const parts = sentence.split(/\s*—\s*/);
    if (offTopic(parts[0])) return "";
    const joined = parts.filter((part) => !offTopic(part)).join(" — ").trim();
    return joined && !/[.!?]$/.test(joined) ? `${joined}.` : joined;
  }).filter(Boolean).join(" ");
  return {
    cv: { ...cv, person: { ...cv.person, subtitle, summary: summary || cv.person.summary }, experience, knowledge, certifications, competencies: competencies.length ? competencies : cv.competencies },
    omitted,
  };
}
