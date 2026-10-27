import { roleGroup } from "@/lib/catalogue/roles";
import type { ApplicationCv } from "./cv-builder";
import { adSectors, statesSector, type Sector } from "./posting-requirements";

// Fixed-term / project work: the letter offers the engagement the ad describes, not a permanent position.
const PROJECT_IN_AD = /\bprojekt(?:einsatz|stelle|mitarbeit)\b|\b\d{1,2}[\s-]*(?:monatig\w*|monate\b|months?\b|meses\b|mois\b)|(?<!un)befrist|temporär|temporaer|temporary|fixed[- ]term|contract (?:role|position)|\ban hour\b|\bper hour\b|pro stunde|stundenlohn|par heure|por hora|duración determinada|contrato temporal/i;
const PROJECT_MONTHS = /\b(\d{1,2})[\s-]*(?:monatig\w*|monate\b|months?\b|meses\b|mois\b)/i;
/** Fixed-term engagement stated in the ad: null when the ad does not describe one; months when it says how long. */
export function projectEngagement(adText: string): { months: number | null } | null {
  if (!PROJECT_IN_AD.test(adText)) return null;
  const months = Number(adText.match(PROJECT_MONTHS)?.[1] ?? NaN);
  return { months: Number.isFinite(months) && months > 0 && months <= 36 ? months : null };
}

export type Family = "ai" | "software" | "systems" | "general";

/** Vocabulary that ties a CV line to a kind of IT role, in the three document languages. */
export const FAMILY_WORDS: Record<Family, RegExp> = {
  software: /\b(apps?|web\w*|saas|software|plattform\w*|platform\w*|plataforma\w*|entwickl\w*|develop\w*|desarroll\w*|frontend|backend|fullstack|api\w*|rest|automati\w*|next\.?js|react\w*|typescript|javascript|node\.?js|tailwind\w*|framer|supabase|postgre\w*|sql|mysql|zod|claude|chatbots?|ocr|vercel|github|ci\/cd|pwa|ki|ia|ai|agent\w*|daten|data|datos)\b/i,
  systems: /\b(support\w*|soporte|helpdesk|help desk|service desk|benutzer\w*|users?|usuarios?|ticket\w*|incident\w*|incidencias?|active directory|microsoft 365|m365|exchange|outlook|teams|sharepoint|mfa|group policy|gpo|entra|intune|windows\w*|systemadmin\w*|systems? admin\w*|sysadmin\w*|administra\w* de sistemas|vmware|vsphere|hyper-v|virtuali\w*|linux|server\w*|servidor\w*|tcp\/ip|dns|dhcp|vlan|vpn|firewall|netzwerk\w*|network\w*|redes?|servicenow|jira|itil|itsm|sla|backup\w*|patch\w*|parches|hardware|drucker|printers?|impresoras?|peripher\w*|powershell|ccna|cisco|infrastru\w*|rechenzentr\w*|datacenters?|centros? de datos|monitor\w*|diagnos\w*|st[öo]rung\w*|fehlerbehebung|troubleshooting|servicedesk|macos|ios|apple|jamf|mdm|endger[äa]t\w*|endpoints?|wissensdatenbank|knowledge base|base de conocimiento|dokumentation\w*|documentation)\b/i,
  // AI roles: models, agents and automation plus the engineering that ships them (APIs, backend, data, delivery).
  ai: /\b(ki|ia|ai|artificial intelligence|künstliche intelligenz|inteligencia artificial|llms?|gpt\w*|claude|openai|anthropic|agent\w*|agenten\w*|chatbots?|automati\w*|workflow\w*|machine learning|ml|rag|prompt\w*|ocr|nlp|python|api\w*|rest|backend|node\.?js|typescript|supabase|postgre\w*|sql|zod|daten|data|datos|saas|plattform\w*|platform\w*|plataforma\w*|vercel|ci\/cd|github)\b/i,
  general: /$^/,
};
// "Agent" alone is a support role ("Service Desk Agent"); only AI agents count.
const AI_TERMS = /\b(ki|ai|ia|artificial intelligence|künstliche intelligenz|inteligencia artificial|machine learning|ml|llms?|genai|gen ai|(?:ai|ki|llm)[\s-]agent\w*|agentic|multi-agent\w*|prompt\w*|nlp|data scien\w*)\b/i;

/** Network and Windows/server administration: never part of an AI application unless the ad names it. */
const INFRA = /\b(netzwerk\w*|network\w*|redes?|vlan|vpn|tcp\/ip|dns|dhcp|firewall|ccna|cisco|windows\w*|active directory|group policy|gpo|systemadmin\w*|systems? admin\w*|sysadmin\w*|server\w*|servidor\w*|hardware|rechenzentr\w*|datacenters?)\b/i;

/** `text`: the posting itself (title + description) — used to rank and keep what the ad actually talks about. */
export interface Focus { family: Family; skills: string[]; text: string; /** Environments the ad names (banking, pharma…). */ sectors?: Sector[] }

/** Kind of role from the job title (fallback: the profile's role) plus the ad's literal skills and text. */
export function jobFocus(position: string, jobSkills: string[], profileRole: string, adText = ""): Focus {
  const group = roleGroup(position) ?? roleGroup(profileRole);
  // AI in the title or among the ad's skills makes it an AI application, whatever the base role.
  const family: Family = group === "ai" || AI_TERMS.test(position) || jobSkills.some((skill) => AI_TERMS.test(skill)) ? "ai"
    : group === "software" || group === "data" ? "software"
    : group && ["systems", "network", "cloud", "security"].includes(group) ? "systems" : "general";
  return { family, skills: jobSkills.map((skill) => skill.toLowerCase()).filter(Boolean), text: `${position} ${adText}`.toLowerCase(), sectors: adSectors(`${position} ${adText}`) };
}

/** Role-family words a line shares with the posting (all families): how much the ad talks about this line. */
export function adOverlap(text: string, focus: Focus) {
  if (!focus.text.trim()) return 0;
  const words = new Set<string>();
  for (const family of ["systems", "software", "ai"] as const) {
    for (const word of text.match(new RegExp(FAMILY_WORDS[family].source, "gi")) ?? []) words.add(word.toLowerCase());
  }
  return [...words].filter((word) => focus.text.includes(word)).length + focus.skills.filter((skill) => text.toLowerCase().includes(skill)).length;
}
const lastYear = (period: string, now: Date) => /heute|present|actualidad|seit|since|desde/i.test(period)
  ? now.getFullYear() : Math.max(0, ...(period.match(/\b(19|20)\d{2}\b/g) ?? []).map(Number));
/** Experience older than this (years since it ended) only stays when the posting names one of its skills. */
const MAX_AGE_YEARS = 12;

const mentionsSkill = (text: string, focus: Focus) => focus.skills.some((skill) => text.toLowerCase().includes(skill));
/** Literal ad skill or the family's vocabulary. AI roles also count software work, as long as it is not systems/network content. */
export const relevantTo = (text: string, focus: Focus) =>
  mentionsSkill(text, focus) || FAMILY_WORDS[focus.family].test(text)
  || (focus.family === "ai" && FAMILY_WORDS.software.test(text) && !INFRA.test(text));
const PASSIVE_LEVEL = /pasiv|passive|passiv|verständnis|comprensi/i;
const isIt = (text: string) => FAMILY_WORDS.software.test(text) || FAMILY_WORDS.systems.test(text);
const firstYear = (period: string) => Number(period.match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);

/**
 * Keeps only what supports this application. Experiences: relevant ones with their relevant
 * achievements; other IT roles and recent non-IT work as a single line (no unexplained gaps);
 * older unrelated roles, roles of another field and long-past roles (unless the ad names their skills)
 * are left out. Skills, competencies and certifications: only relevant ones, technical groups merged,
 * without repeats and ordered by what the ad talks about. Education stays; passive languages only when
 * the ad names them. Nothing is rewritten — lines are kept, dropped or reordered.
 */
export function focusCv(cv: ApplicationCv, focus: Focus, now = new Date()): { cv: ApplicationCv; omitted: string[] } {
  if (focus.family === "general") return { cv, omitted: [] };
  const omitted: string[] = [];
  const recentFrom = now.getFullYear() - 5;
  const experience = cv.experience.flatMap((entry) => {
    const text = `${entry.title} ${entry.bullets.join(" ")}`;
    const namesAdSkill = mentionsSkill(text, focus);
    // The ad values an environment (banking…) this role literally states: it stays, so the letter can cite it.
    if (statesSector(`${entry.company} ${text}`, focus.sectors ?? [])) {
      const bullets = entry.bullets.filter((bullet) => relevantTo(bullet, focus));
      return [{ ...entry, bullets: bullets.length ? bullets : entry.bullets.slice(0, 1) }];
    }
    // A role of another field (a web developer for a service desk) or a long-past one only stays if the ad names its skills.
    const otherField = !relevantTo(entry.title, focus) && (focus.family === "systems" ? [FAMILY_WORDS.software] : [FAMILY_WORDS.systems]).some((re) => re.test(entry.title));
    const tooOld = now.getFullYear() - lastYear(entry.period, now) > MAX_AGE_YEARS;
    // Recent roles always stay (no unexplained gaps); older ones of another field go.
    const older = firstYear(entry.period) < recentFrom && !/heute|present|actualidad|seit|since|desde/i.test(entry.period);
    if (((otherField && older) || tooOld) && !namesAdSkill && isIt(text)) { omitted.push(`${entry.title} · ${entry.company}`); return []; }
    if (relevantTo(text, focus)) {
      const bullets = entry.bullets.filter((bullet) => relevantTo(bullet, focus));
      return [{ ...entry, bullets: bullets.length ? bullets : entry.bullets.slice(0, 1) }];
    }
    // AI applications show other IT roles only when recent (one line, no gap); older ones are left out.
    // Recent work outside IT keeps its one explaining line (never an empty entry).
    if (!isIt(text) && firstYear(entry.period) >= recentFrom) return [{ ...entry, bullets: entry.bullets.slice(0, 1) }];
    // Other IT roles as one line; AI applications only show the recent ones.
    if (isIt(text) && (focus.family !== "ai" || firstYear(entry.period) >= recentFrom)) return [{ ...entry, bullets: [] }];
    omitted.push(`${entry.title} · ${entry.company}`);
    return [];
  });
  // Same area name once; an item already listed in another group is not repeated; groups the ad talks about come first.
  const seen = new Set<string>();
  const merged = new Map<string, string[]>();
  for (const group of cv.knowledge) merged.set(group.area, [...(merged.get(group.area) ?? []), ...group.items]);
  const knowledge = [...merged].flatMap(([area, all], index) => {
    const items = all.filter((item) => relevantTo(item, focus) && !seen.has(item.toLowerCase()));
    items.forEach((item) => seen.add(item.toLowerCase()));
    if (!items.length) omitted.push(area);
    return items.length ? [{ area, items, index, score: items.reduce((sum, item) => sum + adOverlap(item, focus), 0) }] : [];
  }).sort((a, b) => b.score - a.score || a.index - b.index).map(({ area, items }) => ({ area, items }));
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
  // Passive languages only when the ad names them; a public code profile only for development roles.
  const languages = cv.languages.filter((l) => !PASSIVE_LEVEL.test(l.level) || focus.text.includes(l.name.toLowerCase()));
  const contact = cv.person.contact.filter((item) => focus.family !== "systems" || !/github\.com/i.test(item));
  return {
    cv: { ...cv, person: { ...cv.person, subtitle, summary: summary || cv.person.summary, contact }, experience, knowledge, certifications, competencies: competencies.length ? competencies : cv.competencies, languages },
    omitted,
  };
}

const SELF_EMPLOYED_COMPANY = /freelance|selbstst|self-employed|aut[oó]nomo|eigene it-projekte|own it projects|proyectos it propios/i;
const CURRENT = /heute|present|actualidad/i;
const PORTFOLIO_LINE = /^(.*?(?:produktionsportfolio|production portfolio|portfolio de producci[oó]n)\s*:\s*)(.+)$/i;

/**
 * For a user who seeks a permanent position: the current own-projects role keeps exactly the title,
 * company and availability the portfolio states; for a systems posting its product list keeps only
 * helpdesk/service products. Facts are only filtered, never relabelled or added.
 */
export function presentForPermanent(cv: ApplicationCv, focus: Focus): ApplicationCv {
  if (focus.family !== "systems") return cv;
  const experience = cv.experience.map((entry) => {
    if (!SELF_EMPLOYED_COMPANY.test(`${entry.title} ${entry.company}`) || !CURRENT.test(entry.period)) return entry;
    // The product list also names development products: a support posting leaves that bullet out whole.
    // Bullets are only selected, never rewritten, so the CV says exactly what the portfolio says.
    return { ...entry, bullets: entry.bullets.filter((bullet) => !PORTFOLIO_LINE.test(bullet)) };
  });
  return { ...cv, experience };
}

/**
 * A project / fixed-term posting: the CV header keeps only the availability ("Sofort verfügbar") and drops
 * the sought contract type ("Gesucht: Festanstellung 80–100 %"), so CV and letter say the same thing.
 */
export function forEngagement(cv: ApplicationCv, adText: string): ApplicationCv {
  if (!projectEngagement(adText) || !cv.person.availability) return cv;
  return { ...cv, person: { ...cv.person, availability: cv.person.availability.split(" · ")[0] } };
}
