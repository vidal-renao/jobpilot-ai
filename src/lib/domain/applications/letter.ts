import { z } from "zod";
import { FAMILY_WORDS, adOverlap, jobFocus, projectEngagement, type Family, type Focus } from "./relevance";
export { projectEngagement } from "./relevance";
import type { ApplicationCv } from "./cv-builder";
import type { DocumentLocale } from "./language";
import { statesSector, type ContractTerms } from "./posting-requirements";

export const letterSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  salutation: z.string().trim().min(1).max(200),
  paragraphs: z.array(z.string().trim().min(1).max(2500)).min(1).max(8),
  closing: z.string().trim().min(1).max(200),
  signature: z.string().trim().min(1).max(200),
  /** Address lines below the company name (street, "CH-8005 Zürich"); editable by the user. */
  recipient: z.array(z.string().trim().min(1).max(120)).max(4).optional(),
});
export type Letter = z.infer<typeof letterSchema>;

const personName = z.string().trim().min(2).max(120).regex(/^[\p{L}][\p{L}' .-]*$/u);
const personRole = z.string().trim().min(1).max(120);
const personPhone = z.string().trim().min(6).max(30).regex(/^\+?[\d ()/.-]+$/);
/** Another person named in the ad, e.g. the line manager "for questions about the position". */
export const contactPersonSchema = z.object({ name: personName, role: personRole.optional(), phone: personPhone.optional() });
export type ContactPerson = z.infer<typeof contactPersonSchema>;
export const contactSchema = z.object({
  gender: z.enum(["f", "m", "x"]),
  name: personName,
  source: z.enum(["ad", "user"]),
  role: personRole.optional(),
  phone: personPhone.optional(),
  /** Contact for questions about the position itself, when the ad names a different person (call before applying). */
  jobContact: contactPersonSchema.optional(),
});
export type Contact = z.infer<typeof contactSchema>;

/** How the user wants to work, as they stated it (Master Career Profile). Never inferred. */
export interface LetterCommitment {
  seeksPermanent: boolean; openToTravel: boolean; openToRelocation: boolean; openToOnCall: boolean; flexibleHours: boolean;
  dailyLanguageId: string | null;
}
type Flex = "onCall" | "travel" | "hours";
// What the posting itself asks for: those items are named first, with a reference to the ad.
const FLEX_IN_AD: Record<Flex, RegExp> = {
  onCall: /pikett|bereitschaft|on[- ]call|24\s*[/x]\s*7|guardia/i,
  travel: /reise|travel|viaje|aussendienst|field service|déplacement|unterwegs/i,
  hours: /schicht|shift|wochenend|weekend|abendeins|turnos|flexible arbeitszeit/i,
};

export interface LetterJob { id?: string; position: string; company: string | null; location: string | null; companyAddress?: string | null; summary?: string | null; skills?: string[]; /** Fixed-term / part-time wording found in the ad. */ contract?: ContractTerms }

const joinList = (items: string[], and: string) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`);
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Passive languages exactly as the portfolio states them: "Italian, Portuguese: Passive understanding (via Spanish)." */
const passiveLine = (f: { passive: { names: string[]; level: string }[] }, and: string) =>
  f.passive.map((g) => ` ${joinList(g.names, and)}: ${g.level}.`).join("");
/**
 * Detector labels that are ordinary nouns (not product names) stay lower case inside an English or
 * Spanish sentence: "Windows clients, peripherals and printers". German capitalises nouns anyway.
 */
const COMMON_NOUN_LABELS = new Set(["peripherals", "printers"]);
const inSentence = (skills: string[], locale: DocumentLocale) => locale === "de" ? skills
  : skills.map((skill, index) => {
    if (!COMMON_NOUN_LABELS.has(skill.toLowerCase())) return skill;
    return index === 0 ? cap(skill.toLowerCase()) : skill.toLowerCase();
  });
const companyKnown = (company: string | null) => Boolean(company && !/not specified|no indicada|nicht angegeben/i.test(company));
const SELF_EMPLOYED = /freelance|selbstst|self-employed|aut[oó]nomo|eigene it-projekte|own it projects|proyectos it propios/i;
const PASSIVE = /pasiv|passive|passiv|verständnis|comprensi/i;
const PORTFOLIO_BULLET = /(produktionsportfolio|production portfolio|portfolio de producci[oó]n)\s*:\s*(.+)$/i;
const LICENSE = /führerschein|fahrausweis|driving licen[cs]e|permis de conduire|carn[eé] de conducir|permiso de conducir/i;
const LICENSE_IN_AD = LICENSE;
const EFZ_IN_AD = /\bEFZ\b|berufslehre|abgeschlossene lehre|apprenticeship|formación profesional/i;
const RELOCATION_IN_AD = /umzug|relocat|reubica|traslado|wohnsitz/i;
const LANGUAGE_COMPETENCY = /sprach|lingu|idioma|language|DE\s*\/\s*EN/i;

/** Stable 0..n-1 choice per job, so letters differ between jobs but never change on a rebuild. */
function variant(seed: string, n: number) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % n;
}

/** "ICT Supporter (m/w/d) 80-100%" → "ICT Supporter": gender markers and workload do not belong in a letter. */
export function cleanPosition(position: string) {
  return position
    .replace(/\(\s*[mwdfhx]\s*(?:\/\s*[mwdfhx]\s*)+\)/gi, " ")
    .replace(/\b\d{2,3}\s*(?:-|–|bis)\s*\d{2,3}\s*%|\b\d{2,3}\s*%/g, " ")
    .replace(/\(\s*[,/–-]?\s*\)/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;–-]+$/, "")
    .trim() || position.trim();
}

const TITLE = "Frau|Herr|Mrs\\.?|Mr\\.?|Ms\\.?|Sra\\.?|Sr\\.?|Mme\\.?";
// First name + surname (2–3 capitalised words, optional particle such as "von"), never across lines.
const NAME = "[A-ZÄÖÜÉÈÀÂÇ][\\p{L}'-]+(?:[ \\t]+(?:(?:von|van|de|del|della|di|da|der|zu|le|la)[ \\t]+)?[A-ZÄÖÜÉÈÀÂÇ][\\p{L}'-]+){1,2}";
const LABEL = "Ansprechperson|Ansprechpartner(?:in)?|Kontaktperson|Kontakt|Contact person|Contact|Persona de contacto|Personne de contact";
const HR = /\b(human\s*res?sources|HR\b|personal(abteilung|dienst|wesen)?\b|recruit(ing|er|erin|ment)|talent\s*acquisition|people\s*(&|and|und)\s*culture|ressources\s*humaines|recursos\s*humanos)/i;
// Words that look like a name in a heading but are not a person.
const NOT_A_PERSON = new Set(["frau", "herr", "mr", "mrs", "ms", "sra", "sr", "mme", "human", "resources", "ressources", "recruiting", "recruiter", "team", "talent", "acquisition", "people", "culture", "personal", "personalabteilung", "abteilung", "bewerbung", "bewerbungen", "telefon", "tel", "mail", "kontakt", "contact", "ag", "gmbh", "sa", "sàrl", "ltd", "inc", "schweiz", "switzerland", "suisse", "damen", "herren", "geehrte", "geehrter", "jobs", "job", "stellenangebote", "karriere", "career", "careers", "online", "jetzt", "bewerben", "apply", "now", "leiter", "leiterin", "head", "manager", "partner", "partnerin", "business", "service", "support", "it"]);

// Job-title words: a line such as "HR Bereichsverantwortliche" or "ICT Manager Infrastruktur" is a role, not a person.
const ROLE_WORD = /^(?:hr|ict|it|ceo|cto|cio|cfo|coo)$|verantwortlich|leiter|leitung|manager|spezialist|beauftragt|berater|assistent|fachfrau|fachmann|referent|koordinator|officer|recruiter|infrastruktur|bereich/i;
const PHONE = /(?:\+|00)\d{2}[\d \t/.()-]{7,16}\d|\b0\d{2}[ \t/.-]?\d{3}[ \t.-]?\d{2}[ \t.-]?\d{2}\b/;
// "Bei Fragen zur Stelle / zur Bewerbung" blocks (Ihre Kontakte): name, role and phone of each person.
const TOPIC = /(?:bei\s+)?fragen\s+zu[rm]\s+(stelle|bewerbung|bewerbungsprozess|rekrutierung|funktion|position)|questions?\s+(?:about|regarding|on)\s+the\s+(position|role|job|application|recruitment(?:\s+process)?)|questions?\s+(?:sur|concernant)\s+(?:le|la)\s+(poste|candidature)/gi;
const PARTICLE = "(?:von|van|de|del|della|di|da|der|zu|le|la)";

const genderOf = (title: string | undefined) => {
  const value = (title ?? "").toLowerCase();
  return /^(frau|ms|mrs|sra|mme)/.test(value) ? "f" : /^(herr|mr|sr)/.test(value) ? "m" : "x";
};

/** Grammatical gender of a German job title on its own line ("Bereichsverantwortliche", "Leiterin"); "x" when neutral or English. */
export function genderFromRole(role: string | undefined): "f" | "m" | "x" {
  const value = role ?? "";
  if (/(?:erin|istin|antin|entin|orin|eurin|frau|liche|ierte)\b/i.test(value)) return "f";
  if (/(?:leiter|spezialist|berater|assistent|referent|koordinator|licher|ierter|fachmann)\b/i.test(value)) return "m";
  return "x";
}

const notAPerson = (word: string) => NOT_A_PERSON.has(word.toLowerCase()) || ROLE_WORD.test(word);

function toContact(title: string | undefined, name: string, gender?: "f" | "m" | "x"): Contact | null {
  // "Daniel Mundschin ICT" (role run into the name on a flat line): trailing role words are dropped.
  const words = name.trim().split(/\s+/);
  while (words.length > 2 && notAPerson(words.at(-1) ?? "")) words.pop();
  if (words.some(notAPerson)) return null;
  const parsed = contactSchema.safeParse({ gender: title ? genderOf(title) : gender ?? "x", name: words.join(" "), source: "ad" });
  return parsed.success ? parsed.data : null;
}

interface ContactBlock { topic: "application" | "position"; contact: Contact }

/** Persons listed under "Bei Fragen zur Stelle / zur Bewerbung" (one block per person), in posting order. */
function contactBlocks(text: string): ContactBlock[] {
  const topics = [...text.matchAll(TOPIC)];
  const blocks: ContactBlock[] = [];
  topics.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = Math.min(topics[index + 1]?.index ?? text.length, start + 250);
    const segment = text.slice(start, end).replace(/^[\s:–-]+/, "");
    const phone = segment.match(PHONE);
    const head = (phone ? segment.slice(0, phone.index) : segment.split(/\n\s*\n/)[0]).split(/\b(?:Ihr Arbeitsort|Arbeitsort|Your workplace|Jetzt bewerben|Apply now)\b/i)[0].replace(/\b(?:tel(?:efon)?|phone|t)\.?\s*:?\s*$/i, "");
    const lines = head.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return;
    // Lines kept: name, then role. Flattened text: first name + surname, the rest up to the phone is the role.
    const pattern = lines.length >= 2
      ? new RegExp(`^(?:(${TITLE})[ \\t]+)?(${NAME})$`, "u")
      : new RegExp(`^(?:(${TITLE})\\s+)?([A-ZÄÖÜÉÈÀÂÇ][\\p{L}'-]+\\s+(?:${PARTICLE}\\s+)?[A-ZÄÖÜÉÈÀÂÇ][\\p{L}'-]+)(?:\\s+(.{2,120}?))?[\\s,]*$`, "u");
    const found = lines[0].match(pattern);
    if (!found) return;
    const role = (lines.length >= 2 ? lines[1] : found[3])?.replace(/[\s,;]+$/, "").trim();
    const contact = toContact(found[1], found[2], genderFromRole(role));
    if (!contact) return;
    const extra = {
      ...(role && role.length <= 120 && !PHONE.test(role) ? { role } : {}),
      ...(phone ? { phone: phone[0].replace(/\s+/g, " ").trim() } : {}),
    };
    const parsed = contactSchema.safeParse({ ...contact, ...extra });
    const topic = /bewerb|rekrut|appli|recruit|candidature/i.test(match[0]) ? "application" : "position";
    if (parsed.success) blocks.push({ topic, contact: parsed.data });
  });
  return blocks;
}

/**
 * Contact person named in the posting. Only explicit mentions with first name AND surname count
 * (a lone surname is left for the user): labelled ("Ansprechperson: Frau Anna Muster"), introduced
 * by a title ("Herr Peter Meier freut sich…"), or a name line next to the HR signature
 * ("Human Ressources\nHeidi Egli"). Works best on text that keeps the posting's line breaks.
 */
export function contactFromPosting(text: string | null | undefined): Contact | null {
  if (!text) return null;
  // "Ihre Kontakte": the letter goes to the application contact (HR); the position contact is kept for a call.
  const blocks = contactBlocks(text);
  if (blocks.length) {
    const primary = (blocks.find((block) => block.topic === "application") ?? blocks[0]).contact;
    const other = blocks.map((block) => block.contact).find((contact) => contact.name !== primary.name);
    return other ? { ...primary, jobContact: { name: other.name, ...(other.role ? { role: other.role } : {}), ...(other.phone ? { phone: other.phone } : {}) } } : primary;
  }
  const labelled = text.match(new RegExp(`(?:${LABEL})\\s*[:\\-–]?\\s*(?:(${TITLE})[ \\t]+)?(${NAME})`, "u"));
  const fromLabel = labelled ? toContact(labelled[1], labelled[2]) : null;
  if (fromLabel) return fromLabel;
  for (const match of text.matchAll(new RegExp(`(?:^|[^\\p{L}])(${TITLE})[ \\t]+(${NAME})`, "gu"))) {
    const contact = toContact(match[1], match[2]);
    if (contact) return contact;
  }
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const nameLine = new RegExp(`^(?:(${TITLE})[ \\t]+)?(${NAME})(?:\\s*[,|–-].*)?$`, "u");
  for (let index = 0; index < lines.length; index++) {
    if (!HR.test(lines[index])) continue;
    for (const neighbour of [lines[index], lines[index + 1], lines[index - 1]]) {
      const match = neighbour?.match(nameLine);
      // Signature "Ursula Hofmeier / HR Bereichsverantwortliche": the separate role line gives the gender.
      const contact = match ? toContact(match[1], match[2], neighbour === lines[index] ? "x" : genderFromRole(lines[index])) : null;
      if (contact) return contact;
    }
  }
  return null;
}

/** @deprecated kept for callers working on single-line summaries; same rules as {@link contactFromPosting}. */
export const contactFromAd = contactFromPosting;

const STREET = /\b([A-ZÄÖÜ][\p{L}.'-]*(?:strasse|straße|str\.|weg|gasse|platz|allee|ring|rain|matte|quai|hof|halde|feld)(?:\s+[A-ZÄÖÜ][\p{L}-]*)?\s+\d{1,4}\s?[a-zA-Z]?)\b/u;
const POSTAL = /(?:\b(?:CH|FL|LI)\s?-\s?)?\b([1-9]\d{3})\s+([A-ZÄÖÜÉÈ][\p{L}.'-]+(?:[ -][A-ZÄÖÜÉÈ][\p{L}.'-]+)?)/u;
const UNKNOWN_PLACE = /not specified|no indicada|nicht angegeben/i;
const PO_BOX = /\b(?:Postfach|Case postale|Casella postale|P\.?\s?O\.?\s?Box)(?:\s+\d{1,6})?/i;

/**
 * Postal address of the employer as written in the posting or the job location:
 * ["Pfingstweidstrasse 60b", "CH-8005 Zürich"]. Only literal text is used; nothing is looked up.
 */
export function addressFrom(...texts: (string | null | undefined)[]): string[] | null {
  for (const text of texts) {
    if (!text || UNKNOWN_PLACE.test(text)) continue;
    const street = text.match(STREET);
    const after = street ? text.slice((street.index ?? 0) + street[0].length, (street.index ?? 0) + street[0].length + 60) : "";
    const postal = after.match(POSTAL);
    if (street && postal) {
      const liechtenstein = /\b(FL|LI)\s?-/.test(after) || /^9(4[89]|49)\d$/.test(postal[1]);
      // "Bienentalstrasse 7 / Postfach 599 / 4410 Liestal": the P.O. box stays a line of its own.
      const box = after.slice(0, postal.index).match(PO_BOX)?.[0].replace(/\s+/g, " ").trim();
      return [street[1].trim(), ...(box ? [box] : []), `${liechtenstein ? "FL" : "CH"}-${postal[1]} ${postal[2].trim()}`];
    }
  }
  return null;
}

/** Personal salutation when the contact is known; the generic formula only when it is not. */
export function salutationFor(locale: DocumentLocale, contact: Contact | null) {
  const last = contact?.name.split(/\s+/).at(-1) ?? "";
  if (locale === "de") return !contact ? "Sehr geehrte Damen und Herren" : contact.gender === "f" ? `Sehr geehrte Frau ${last}` : contact.gender === "m" ? `Sehr geehrter Herr ${last}` : `Guten Tag ${contact.name}`;
  if (locale === "en") return !contact ? "Dear Hiring Team," : contact.gender === "f" ? `Dear Ms ${last},` : contact.gender === "m" ? `Dear Mr ${last},` : `Dear ${contact.name},`;
  return !contact ? "Estimado equipo de selección:" : contact.gender === "f" ? `Estimada Sra. ${last}:` : contact.gender === "m" ? `Estimado Sr. ${last}:` : `Estimado/a ${contact.name}:`;
}

/** Own projects / self-employment: not the evidence a permanent-position letter leads with. */
const isOwnWork = (item: { title: string; company: string }) => SELF_EMPLOYED.test(`${item.title} ${item.company}`);

/**
 * Experiences ranked by evidence for this ad: matched skills (×2), then the role words the posting itself
 * uses; ties keep CV order (most recent first). `skipOwn` leaves out own projects / self-employment.
 */
export function rankedExperiences(cv: ApplicationCv, matchedSkills: string[], focus: Focus | null = null, skipOwn = false) {
  return cv.experience
    .map((item, index) => {
      const text = `${item.title} ${item.bullets.join(" ")}`;
      const skills = matchedSkills.filter((skill) => text.toLowerCase().includes(skill.toLowerCase())).length;
      return { item, index, score: skills * 2 + (focus ? adOverlap(text, focus) : 0) };
    })
    .filter(({ item }) => item.bullets.length > 0 && !(skipOwn && isOwnWork(item)))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item, index, score }) => ({ ...item, latest: index === 0, score }));
}

/** The experience whose own text mentions most of the matched job skills; ties keep CV order (most recent first). */
export type RankedExperience = ReturnType<typeof rankedExperiences>[number];
export function mostRelevantExperience(cv: ApplicationCv, matchedSkills: string[], focus: Focus | null = null, skipOwn = false): RankedExperience | null {
  return rankedExperiences(cv, matchedSkills, focus, skipOwn).at(0) ?? null;
}

/** Number of distinct role-family terms in a line (a bullet about SaaS and automation beats one about a single platform). */
const familyHits = (text: string, family: Family) =>
  new Set((text.match(new RegExp(FAMILY_WORDS[family].source, "gi")) ?? []).map((word) => word.toLowerCase())).size;

/** Two achievements of the chosen experience: literal skill mentions first, then words of the role family; ties keep the user's order. */
function pickProof(bullets: string[], skills: string[], family: Family, focus: Focus | null = null, count = 2) {
  return bullets
    .map((text, index) => ({ text, index, score: skills.filter((s) => text.toLowerCase().includes(s.toLowerCase())).length * 2 + familyHits(text, family) + (focus ? adOverlap(text, focus) * 2 : 0) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count).sort((a, b) => a.index - b.index).map((b) => b.text);
}

const levelOf = (level: string) => level.match(/\b([ABC][12])\b/)?.[1] ?? level.split(/\s+[—–(]/)[0];

interface Facts {
  position: string; at: string | null; role: string; skills: string[]; family: Family; pick: (n: number) => number;
  relevant: RankedExperience | null; second: RankedExperience | null; proof: string[]; extras: string[]; products: string | null;
  active: string[]; passive: { names: string[]; level: string }[]; availability: string | null;
  permanent: boolean; project: { months: number | null } | null; currentOwn: string | null; inAd: Flex[]; otherFlex: Flex[]; relocation: boolean; daily: { name: string; level: string } | null;
  license: string | null; equivalence: string | null;
}

/** All sentences per language. Every placeholder is a fact from the CV, the ad or the match. */
const COPY: Record<DocumentLocale, {
  subject: (f: Facts) => string; and: string; closing: string;
  hook: Record<Family, ((f: Facts) => string)[]>; skills: (f: Facts) => string;
  lead: { own: (f: Facts) => string; latest: (f: Facts) => string; other: (f: Facts) => string; examples: string };
  extras: (f: Facts) => string; products: (f: Facts) => string; languages: (f: Facts) => string; finale: ((f: Facts) => string)[];
  permanent: (f: Facts) => string; project: (f: Facts) => string; flex: Record<Flex, string>; commitment: (f: Facts, list: (items: Flex[]) => string) => string;
  license: (f: Facts) => string; equivalence: (f: Facts) => string;
}> = {
  de: {
    subject: (f) => `Bewerbung als ${f.position}`, and: "und", closing: "Freundliche Grüsse",
    hook: {
      ai: [
        (f) => `KI schafft dann echten Mehrwert, wenn sie zuverlässig in realen Abläufen läuft – nicht nur im Prototyp. Genau dort setze ich an, und genau deshalb möchte ich als ${f.position}${f.at ? ` bei ${f.at}` : ""} mitwirken.`,
        (f) => `Ihre Stelle als ${f.position}${f.at ? ` bei ${f.at}` : ""} verbindet zwei Dinge, die mich antreiben: KI-Modelle, die Arbeit spürbar vereinfachen, und saubere Software, die sie in den Alltag bringt.`,
      ],
      software: [
        (f) => f.products
          ? `ich entwickle Anwendungen nicht nur – ich bringe sie auch in Produktion und halte sie dort stabil. Diese Verantwortung vom ersten Commit bis zum Live-Betrieb möchte ich als ${f.position}${f.at ? ` bei ${f.at}` : ""} einbringen.`
          : `Produkte, die Menschen gerne nutzen, entstehen aus sauberem Code und klaren Entscheidungen. Mit diesem Anspruch bewerbe ich mich als ${f.position}${f.at ? ` bei ${f.at}` : ""}.`,
        (f) => `Ihre Ausschreibung als ${f.position}${f.at ? ` bei ${f.at}` : ""} beschreibt genau die Arbeit, die mich motiviert: durchdachte Lösungen bauen, die im Alltag funktionieren.`,
      ],
      systems: [
        (f) => `wenn die IT reibungslos läuft, merkt es niemand – genau diesen Zustand herzustellen, ist meine Arbeit. Deshalb bewerbe ich mich als ${f.position}${f.at ? ` bei ${f.at}` : ""}.`,
        (f) => `stabile Systeme und schneller, verlässlicher Support sind für mich die Grundlage jedes produktiven Teams. Diese Haltung möchte ich als ${f.position}${f.at ? ` bei ${f.at}` : ""} einbringen.`,
      ],
      general: [(f) => `Ihre Ausschreibung als ${f.position}${f.at ? ` bei ${f.at}` : ""} trifft genau meinen beruflichen Schwerpunkt: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "und")} – die Schwerpunkte aus Ihrem Inserat – gehören zu den Kenntnissen, die ich in meinem Lebenslauf beschreibe.` : ` ${f.skills[0]} – ein Schwerpunkt aus Ihrem Inserat – gehört zu den Kenntnissen, die ich in meinem Lebenslauf beschreibe.`),
    lead: {
      own: (f) => `Meine aktuelle Tätigkeit: ${f.relevant!.title}.`,
      latest: (f) => `Zuletzt war ich als ${f.relevant!.title} bei ${f.relevant!.company} tätig.`,
      other: (f) => `Besonders relevant für diese Stelle ist meine Erfahrung als ${f.relevant!.title} bei ${f.relevant!.company}${f.second ? ` sowie als ${f.second.title} bei ${f.second.company}` : ""}.`,
      examples: "Einige Beispiele:",
    },
    extras: (f) => `Weitere Schwerpunkte meines Lebenslaufs: ${joinList(f.extras, "und")}.`,
    permanent: (f) => `${f.currentOwn ? `Meine aktuelle Tätigkeit: ${f.currentOwn}. ` : ""}Ich suche bewusst eine Festanstellung: Ich möchte mich langfristig in ein Team einbringen, Verantwortung übernehmen und ${f.at ? `gemeinsam mit ${f.at}` : "mit dem Unternehmen"} wachsen.`,
    project: (f) => `Für einen Projekteinsatz${f.project?.months ? ` von ${f.project.months} Monaten` : ""} bin ich offen und kann sofort starten.`,
    license: (f) => `Den ${f.license} besitze ich, wie in Ihrem Inserat gefordert.`,
    equivalence: (f) => `Meine höhere Berufsausbildung ist ${f.equivalence}.`,
    flex: { onCall: "Pikettdienst", travel: "Reisetätigkeit", hours: "flexible Arbeitszeiten" },
    commitment: (f, list) => [
      f.inAd.length ? `${cap(list(f.inAd))} ${f.inAd.length > 1 || f.inAd[0] === "hours" ? "sind" : "ist"}, wie in Ihrem Inserat beschrieben, für mich kein Hindernis, sondern Teil der Aufgabe.` : null,
      f.license ? COPY.de.license(f) : null,
      f.relocation ? "Für diese Stelle ziehe ich auch um." : null,
    ].filter(Boolean).join(" "),
    products: (f) => f.family === "systems"
      ? `Aus meinen eigenen IT-Projekten:\n– ${f.products}`
      : `Parallel dazu entwickle und betreibe ich eigene Anwendungen, die heute in Produktion laufen – darunter ${f.products}. Dabei verantworte ich den gesamten Weg – von der Architektur bis zum laufenden Betrieb.`,
    languages: (f) => `Sprachlich bin ich breit aufgestellt: ${joinList(f.active, "und")}.${passiveLine(f, "und")}${f.daily ? ` Mein ${f.daily.name} nutze ich täglich – im Beruf wie im Alltag –, verständige mich gut und bilde mich laufend weiter.` : ""}`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}Ich freue mich auf ein persönliches Gespräch – und darauf, in Ihrem Team schnell einen echten Beitrag zu leisten.`,
      (f) => `${f.availability ? `${f.availability} – ` : ""}gerne überzeuge ich Sie in einem persönlichen Gespräch davon, was ich Ihrem Team bringe.`,
    ],
  },
  en: {
    subject: (f) => `Application for ${f.position}`, and: "and", closing: "Kind regards",
    hook: {
      ai: [
        (f) => `AI creates real value once it runs reliably inside real workflows – not just in a prototype. That is where I focus, and it is why I would like to join you as ${f.position}${f.at ? ` at ${f.at}` : ""}.`,
        (f) => `Your ${f.position} role${f.at ? ` at ${f.at}` : ""} combines two things that drive me: AI models that make work noticeably easier, and well-built software that brings them into everyday use.`,
      ],
      software: [
        (f) => f.products
          ? `I do not just build applications – I take them to production and keep them running. That end-to-end ownership, from the first commit to live operation, is what I would bring to your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`
          : `Products people enjoy using come from clean code and clear decisions. That is the standard I bring to your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`,
        (f) => `Your ${f.position} vacancy${f.at ? ` at ${f.at}` : ""} describes exactly the work that motivates me: building well-considered solutions that hold up in daily use.`,
      ],
      systems: [
        (f) => `When IT runs smoothly, nobody notices – creating exactly that state is my job. That is why I am applying for your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`,
        (f) => `Stable systems and fast, dependable support are the foundation of every productive team. That is the attitude I would bring to your ${f.position} role${f.at ? ` at ${f.at}` : ""}.`,
      ],
      general: [(f) => `Your ${f.position} vacancy${f.at ? ` at ${f.at}` : ""} matches my professional focus: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "and")} – the focus areas of your ad – are among the skills described in my CV.` : ` ${f.skills[0]} – a focus area of your ad – is among the skills described in my CV.`),
    lead: {
      own: (f) => `My current work: ${f.relevant!.title}.`,
      latest: (f) => `Most recently I worked as ${f.relevant!.title} at ${f.relevant!.company}.`,
      other: (f) => `Particularly relevant to this role is my experience as ${f.relevant!.title} at ${f.relevant!.company}${f.second ? ` and as ${f.second.title} at ${f.second.company}` : ""}.`,
      examples: "A few examples:",
    },
    extras: (f) => `My CV also describes ${f.extras.length > 1 ? "these areas" : "this area"}: ${f.extras.join("; ")}.`,
    permanent: (f) => `${f.currentOwn ? `My current work: ${f.currentOwn}. ` : ""}I am deliberately looking for a permanent position: I want to commit long term to one team, take ownership and grow ${f.at ? `with ${f.at}` : "with the company"}.`,
    project: (f) => `I am open to a ${f.project?.months ? `${f.project.months}-month ` : ""}project engagement and can start right away.`,
    license: (f) => `As your ad requires, I hold a ${f.license}.`,
    equivalence: (f) => `My higher vocational qualification is ${f.equivalence}.`,
    flex: { onCall: "on-call duty", travel: "travel", hours: "flexible working hours" },
    commitment: (f, list) => [
      f.inAd.length ? `${cap(list(f.inAd))} – as described in your ad – ${f.inAd.length > 1 || f.inAd[0] === "hours" ? "are" : "is"} part of the job for me, not an obstacle.` : null,
      f.license ? COPY.en.license(f) : null,
      f.relocation ? "I am willing to relocate for this role." : null,
    ].filter(Boolean).join(" "),
    products: (f) => f.family === "systems"
      ? `From my own IT projects:\n– ${f.products}`
      : `Alongside this I build and run my own applications in production, including ${f.products}, owning the whole path from architecture to live operation.`,
    languages: (f) => `I work across languages: ${joinList(f.active, "and")}.${passiveLine(f, "and")}${f.daily ? ` I use my ${f.daily.name} every day, at work and in daily life, communicate well and keep improving it.` : ""}`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}I look forward to a personal conversation – and to making a real contribution to your team quickly.`,
      (f) => `${f.availability ? `${f.availability} – ` : ""}I would be glad to show you in person what I bring to your team.`,
    ],
  },
  es: {
    subject: (f) => `Candidatura: ${f.position}`, and: "y", closing: "Un cordial saludo",
    hook: {
      ai: [
        (f) => `La IA aporta valor real cuando funciona de forma fiable dentro de procesos reales, no solo en un prototipo. Ahí es donde pongo el foco, y por eso me gustaría incorporarme como ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
        (f) => `Su puesto de ${f.position}${f.at ? ` en ${f.at}` : ""} une dos cosas que me motivan: modelos de IA que simplifican el trabajo de verdad y software bien construido que los lleva al día a día.`,
      ],
      software: [
        (f) => f.products
          ? `No solo desarrollo aplicaciones: las llevo a producción y las mantengo estables. Esa responsabilidad de principio a fin, del primer commit al servicio en vivo, es lo que aportaría como ${f.position}${f.at ? ` en ${f.at}` : ""}.`
          : `Los productos que la gente usa con gusto nacen de un código limpio y de decisiones claras. Con esa exigencia me presento al puesto de ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
        (f) => `Su oferta de ${f.position}${f.at ? ` en ${f.at}` : ""} describe justo el trabajo que me motiva: construir soluciones bien pensadas que funcionan en el día a día.`,
      ],
      systems: [
        (f) => `Cuando la IT funciona sin fricciones, nadie lo nota, y conseguir precisamente eso es mi trabajo. Por eso me presento al puesto de ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
        (f) => `Unos sistemas estables y un soporte rápido y fiable son la base de cualquier equipo productivo. Esa es la actitud que aportaría como ${f.position}${f.at ? ` en ${f.at}` : ""}.`,
      ],
      general: [(f) => `Su oferta de ${f.position}${f.at ? ` en ${f.at}` : ""} encaja con mi especialidad profesional: ${f.role}.`],
    },
    skills: (f) => (f.skills.length > 1 ? ` ${joinList(f.skills, "y")}, los ejes de su anuncio, figuran entre los conocimientos descritos en mi CV.` : ` ${f.skills[0]}, uno de los ejes de su anuncio, figura entre los conocimientos descritos en mi CV.`),
    lead: {
      own: (f) => `Mi actividad actual: ${f.relevant!.title}.`,
      latest: (f) => `Mi experiencia más reciente es como ${f.relevant!.title} en ${f.relevant!.company}.`,
      other: (f) => `Especialmente relevante para este puesto es mi experiencia como ${f.relevant!.title} en ${f.relevant!.company}${f.second ? ` y como ${f.second.title} en ${f.second.company}` : ""}.`,
      examples: "Algunos ejemplos:",
    },
    extras: (f) => `Mi CV también describe ${f.extras.length > 1 ? "estos ámbitos" : "este ámbito"}: ${f.extras.join("; ")}.`,
    permanent: (f) => `${f.currentOwn ? `Mi actividad actual: ${f.currentOwn}. ` : ""}Busco de forma consciente un puesto fijo: quiero comprometerme a largo plazo con un equipo, asumir responsabilidad y crecer ${f.at ? `con ${f.at}` : "con la empresa"}.`,
    project: (f) => `Estoy abierto a un proyecto${f.project?.months ? ` de ${f.project.months} meses` : ""} y puedo empezar de inmediato.`,
    license: (f) => `Tengo el ${f.license}, tal como pide su anuncio.`,
    equivalence: (f) => `Mi formación profesional superior es ${f.equivalence}.`,
    flex: { onCall: "las guardias", travel: "los viajes", hours: "la flexibilidad horaria" },
    commitment: (f, list) => [
      f.inAd.length ? `${cap(list(f.inAd))}, como indica su anuncio, ${f.inAd.length > 1 || f.inAd[0] !== "hours" ? "son" : "es"} para mí parte del trabajo, no un obstáculo.` : null,
      f.license ? COPY.es.license(f) : null,
      f.relocation ? "Por este puesto estoy dispuesto a mudarme." : null,
    ].filter(Boolean).join(" "),
    products: (f) => f.family === "systems"
      ? `De mis proyectos IT propios:\n– ${f.products}`
      : `En paralelo desarrollo y mantengo aplicaciones propias en producción, entre ellas ${f.products}, y me encargo de todo el recorrido, de la arquitectura a la operación en vivo.`,
    languages: (f) => `Trabajo en varios idiomas: ${joinList(f.active, "y")}.${passiveLine(f, "y")}${f.daily ? ` Uso el ${f.daily.name.toLowerCase()} a diario, en el trabajo y en el día a día, me comunico bien y sigo formándome.` : ""}`,
    finale: [
      (f) => `${f.availability ? `${f.availability}. ` : ""}Me encantaría tener una entrevista personal y empezar pronto a aportar valor real a su equipo.`,
      (f) => `${f.availability ? `${f.availability}; ` : ""}con gusto les demostraré en una entrevista lo que puedo aportar a su equipo.`,
    ],
  },
};

/**
 * Deterministic cover letter (no AI): a role-specific opening, the most relevant experience with
 * two of the user's own achievements, the move to a permanent position, competencies and own products,
 * the user's stated commitment (on-call, travel, flexible hours, relocation — what the ad asks for first),
 * languages and availability. Every fact comes from the CV, the user's commitment, the ad or the skill match.
 */
export function buildLetter(cv: ApplicationCv, job: LetterJob, matchedSkills: string[], locale: DocumentLocale, contact: Contact | null = null, commitment: LetterCommitment | null = null): Letter {
  const copy = COPY[locale];
  const seed = job.id ?? `${job.position}|${job.company ?? ""}`;
  const adText = `${job.position} ${job.summary ?? ""}`;
  // Same role family as the focused CV: title plus the ad's own skills; the ad text ranks the evidence.
  const focus = jobFocus(job.position, job.skills ?? matchedSkills, cv.person.title, job.summary ?? "");
  const family = focus.family;
  const seeksPermanent = Boolean(commitment?.seeksPermanent);
  const project = projectEngagement(adText);
  // A permanent-position letter leads with employment evidence, not with own projects.
  const ranked = rankedExperiences(cv, matchedSkills, focus, seeksPermanent);
  const relevant = ranked.at(0) ?? null;
  const runnerUp = ranked.at(1);
  let second = runnerUp && runnerUp.score > 0 ? runnerUp : null;
  // The ad values an environment (banking…): cite the role that literally states it, after the best evidence.
  const inSector = (e: RankedExperience) => statesSector(`${e.company} ${e.title} ${e.bullets.join(" ")}`, focus.sectors ?? []);
  if (relevant && !inSector(relevant) && !(second && inSector(second))) second = ranked.find((e) => e !== relevant && inSector(e)) ?? second;
  const skillsLower = matchedSkills.map((s) => s.toLowerCase());
  const productsLine = cv.experience.flatMap((e) => e.bullets).map((b) => b.match(PORTFOLIO_BULLET)?.[2]?.trim()).find(Boolean) ?? null;
  // Service/support roles cite the own-projects helpdesk bullet verbatim (unless it already leads the letter);
  // development roles cite the full product list as the portfolio states it.
  const ownRole = cv.experience.find(isOwnWork) ?? null;
  const ownHelpdesk = ownRole && ![relevant, second].some((e) => e && isOwnWork(e))
    ? ownRole.bullets.find((b) => !PORTFOLIO_BULLET.test(b) && /help\s*desk|ticket|service/i.test(b)) ?? null
    : null;
  const products = family === "systems" ? ownHelpdesk : productsLine;
  const current = cv.experience[0] ?? null;
  const offered = (["onCall", "travel", "hours"] as const).filter((flex) =>
    flex === "onCall" ? commitment?.openToOnCall : flex === "travel" ? commitment?.openToTravel : commitment?.flexibleHours);
  // Requirements the ad states and the user's CV answers: driving licence, Swiss vocational equivalence.
  const license = LICENSE_IN_AD.test(adText) ? cv.person.footer.find((item) => LICENSE.test(item)) ?? null : null;
  const equivalence = EFZ_IN_AD.test(adText) ? cv.education.map((e) => e.detail.split(/\s*·\s*/).find((part) => /EFZ/.test(part))).find(Boolean) ?? null : null;
  const competencyHead = (c: string) => c.split(/\s+[–—-]\s+/)[0].trim();
  const proof = relevant ? pickProof(relevant.bullets.filter((b) => !PORTFOLIO_BULLET.test(b)), matchedSkills, family, focus, second ? 1 : 2) : [];
  const secondProof = second ? pickProof(second.bullets.filter((b) => !PORTFOLIO_BULLET.test(b)), matchedSkills, family, focus, 1) : [];
  const facts: Facts = {
    position: cleanPosition(job.position),
    at: companyKnown(job.company) ? job.company : null,
    role: cv.person.title,
    skills: inSentence(matchedSkills.slice(0, 4), locale),
    family,
    pick: (n) => variant(seed, n),
    relevant,
    second,
    proof: [...proof, ...secondProof],
    // Up to two further competencies the ad talks about (their headline only), not repeating the skills already named.
    extras: cv.competencies
      // Languages have their own paragraph; a competency like "Dreisprachiger Support" is not a field of practice.
      .filter((c) => !LANGUAGE_COMPETENCY.test(c) && (adOverlap(c, focus) > 0 || FAMILY_WORDS[family].test(c)) && !skillsLower.slice(0, 4).some((s) => c.toLowerCase().includes(s)))
      .sort((a, b) => adOverlap(b, focus) - adOverlap(a, focus))
      .slice(0, 2).map(competencyHead),
    products,
    active: cv.languages.filter((l) => !PASSIVE.test(l.level)).map((l) => `${l.name} (${levelOf(l.level)})`),
    // Passive languages with the portfolio's own level wording, grouped when the wording is the same.
    passive: cv.languages.filter((l) => PASSIVE.test(l.level)).reduce<{ names: string[]; level: string }[]>((groups, l) => {
      const group = groups.find((g) => g.level === l.level);
      if (group) group.names.push(l.name); else groups.push({ names: [l.name], level: l.level });
      return groups;
    }, []),
    availability: cv.person.availability?.split(" · ")[0] ?? null,
    // The user said they seek a permanent position: say it plainly, without a freelance label.
    // A project / fixed-term or part-time ad gets no "permanent position" paragraph (the review list asks the user).
    permanent: seeksPermanent && !project && !job.contract?.temporary && !job.contract?.partTime,
    project,
    // Self-employment is named only for users who did not ask for a permanent position.
    currentOwn: !seeksPermanent && current && isOwnWork(current) && !relevant?.latest ? current.title : null,
    // Flexibility the ad itself asks for (and the user offers); relocation only when the ad mentions it.
    inAd: offered.filter((flex) => FLEX_IN_AD[flex].test(adText)),
    otherFlex: offered.filter((flex) => !FLEX_IN_AD[flex].test(adText)),
    relocation: Boolean(commitment?.openToRelocation) && RELOCATION_IN_AD.test(adText),
    daily: (() => {
      const language = commitment?.dailyLanguageId ? cv.languages.find((l) => l.sourceId === commitment.dailyLanguageId && !PASSIVE.test(l.level)) : null;
      return language ? { name: language.name, level: levelOf(language.level) } : null;
    })(),
    license,
    equivalence,
  };
  const hooks = copy.hook[facts.family];
  const salutation = salutationFor(locale, contact);
  // German letters continue in lower case after "Sehr geehrte …,"; the others start a sentence.
  const opening = hooks[facts.pick(hooks.length)](facts) + (facts.skills.length ? copy.skills(facts) : "");
  const first = locale === "de" ? opening : opening.charAt(0).toUpperCase() + opening.slice(1);
  const experience = relevant
    ? `${isOwnWork(relevant) && relevant.latest ? copy.lead.own(facts) : relevant.latest && !second ? copy.lead.latest(facts) : copy.lead.other(facts)}${facts.proof.length ? ` ${copy.lead.examples}\n${facts.proof.map((b) => `– ${b}`).join("\n")}` : ""}`
    : null;
  const list = (items: Flex[]) => joinList(items.map((flex) => copy.flex[flex]), copy.and);
  const strengths = [facts.extras.length ? copy.extras(facts) : null, facts.equivalence ? copy.equivalence(facts) : null, facts.products ? copy.products(facts) : null].filter(Boolean).join(" ");
  const paragraphs = [
    first,
    experience,
    strengths || null,
    facts.inAd.length || facts.relocation || facts.license ? copy.commitment(facts, list) : null,
    facts.project ? copy.project(facts) : facts.permanent ? copy.permanent(facts) : null,
    facts.active.length ? copy.languages(facts) : null,
    copy.finale[facts.pick(copy.finale.length)](facts),
  ].filter((p): p is string => Boolean(p));
  // The employer address stated in the posting first; older jobs kept it in `location` or only in the text.
  const recipient = addressFrom(job.companyAddress, job.location, job.summary);
  return { subject: copy.subject(facts), salutation, paragraphs, closing: copy.closing, signature: cv.person.name, ...(recipient ? { recipient } : {}) };
}
