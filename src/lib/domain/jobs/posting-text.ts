import { normalizeText } from "@/lib/catalogue/roles";
import { placeOf } from "@/lib/catalogue/places";
import { skillsInText } from "@/lib/domain/ingestion/email";
import { addressFrom, contactFromPosting } from "@/lib/domain/applications/letter";
import { canonicalPortalUrl, type JobDraft, type OwnJobMatch } from "./link-import";

export const MAX_POSTING_TEXT = 30_000;

const MD_LINK = /\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g;
const URL_RE = /https?:\/\/[^\s)<>"]+/g;
const WORKLOAD = /\b(\d{2,3}\s*(?:[-–]\s*\d{2,3}\s*)?%)/;
// In the body only a labelled workload or a range counts ("SLA above 95%" is not a workload).
const WORKLOAD_IN_BODY = /(?:pensum|arbeitspensum|beschäftigungsgrad|anstellungsgrad|workload|taux d'activité|taux d'occupation|jornada)\s*:?\s*(?:von\s+)?(\d{2,3}\s*(?:[-–]\s*\d{2,3}\s*)?%)|\b(\d{2,3}\s*[-–]\s*\d{2,3}\s*%)/i;
const PLACE = /^(?:(?:Homeoffice|Home office|Hybrid|Remote|Vor Ort|On-site)\s+in\s+)?([A-ZÄÖÜÉÈ][\p{L}.' -]{1,40},\s?[A-Z]{2})$/u;
// Where the job is actually done, as the posting labels it ("Anstellungsort: Basel"). It wins over a
// postal address, which in agency/footer blocks is often the employer's office, not the workplace.
const WORKPLACE_LABEL = /^(?:anstellungsort|arbeitsort|einsatzort|dienstort|standort|work location|place of work|job location|location|lieu de travail|lugar de trabajo)\s*:?\s*(.*)$/i;
const STRONG_WORKPLACE_LABEL = /^(?:anstellungsort|arbeitsort|einsatzort|dienstort|lieu de travail|lugar de trabajo|place of work|work location)\b/i;
// Pay lines ("CHF 40 - CHF 55 an hour", "CHF 90'000 pro Jahr") are never the title or the company.
const SALARY = /^(?:(?:chf|eur|usd|fr\.?|€|\$)\s*[\d'’.,]+|[\d'’.,]+\s*(?:chf|eur|fr\.?))|\b(?:an hour|per hour|pro stunde|par heure|por hora|a year|per year|pro jahr|par an|al año|pro monat|per month)\b|^(?:salary|gehalt|lohn|salaire|salario)\s*:/i;
// Portal header "Hirex GmbH - Basel, BS": the employer, a dash, then the workplace.
const COMPANY_PLACE = /^(.{2,80}?)\s+[-–]\s+((?:(?:Homeoffice|Home office|Hybrid|Remote)\s+in\s+)?[A-ZÄÖÜÉÈ][\p{L}.' -]{1,40},\s?[A-Z]{2})$/u;
const DESCRIPTION_HEADINGS = /^(vollständige stellenbeschreibung|stellenbeschreibung|full job description|job description|description du poste|descripción( del empleo)?|ihre aufgaben|about the role|overview)\s*:?$/i;
// Portal chrome copied with the page: buttons, ratings, salary placeholders, separators.
const NOISE = /^(jetzt bewerben|apply now|bewerben|postuler|solicitar|·|•|\d(?:[.,]\d)?|\d+(?:[.,]\d+)?\s*(?:sterne|stars)?|keine gehaltsinformationen angegeben|no salary information|homeoffice|home office|hybrid|remote|vor ort|vollzeit|teilzeit|festanstellung|full-time|part-time|stellenbeschreibung|job details|details zum job|\d{2,3}\s*%)$/i;

// Image alt text copied with the page ("Company logo for, Psychiatrie Baselland."): names the employer, never the title.
const LOGO = /^(?:company logo(?:\s+(?:for|of))?|logo\s+(?:von|of|for|de|der|des)|firmenlogo|unternehmenslogo|arbeitgeberlogo)\b[\s,:]*(.*?)[\s.]*$/i;

// Section headings of the posting body ("Über die Bell Food Group und deine neue Rolle", "Deine Aufgaben"):
// never the job title. A sentence (question, exclamation, long line) is never a title either.
const SECTION_HEADING = /^(?:(?:über|ueber|about|à propos(?: de)?|a propos(?: de)?|sobre)\s|(?:deine|ihre|dein|ihr|unsere?|your|our|tes|vos|tus|sus)\s+(?:aufgaben|profil|rolle|role|tasks|responsibilities|benefits|vorteile|perks|qualifikationen|kompetenzen|mission|missions|tâches|tareas|perfil|team)\b|(?:wir bieten|das bieten wir|was wir bieten|was dich erwartet|what we offer|what you(?:'ll)? bring|what you(?:'ll)? do|unser angebot|benefits|über uns|about us|qui sommes-nous|nous offrons|ofrecemos|requisitos|kontakt|contact)\b)/i;
const isSentence = (line: string) => /[?!]$/.test(line) || line.split(" ").length > 14;
// "Über die Bell Food Group und deine neue Rolle" → the employer.
const ABOUT_COMPANY = /^(?:über|ueber|about|à propos de|a propos de|sobre)\s+(?:die|den|das|der|the|la|le|l'|el|los|las)?\s*(.+?)(?:\s+(?:und|and|et|y)\s+.*)?[.:]?$/i;
const NOT_A_COMPANY = /^(?:uns|us|nous|nosotros|this role|the role|the job|this job|the company|the team|das team|the position|die stelle|die rolle|den job|diese stelle|el puesto|le poste)$/i;
// "… suchen wir per sofort eine/n IT Supporter (m/w/d)" / "… als ICT System Engineer (m/w/d)": a title stated in the body.
const BODY_TITLE = /(?:\bals\b|\bas an?\b|\bcomme\b|\bcomo\b|suchen wir\b[^.\n]{0,40}?\b(?:eine\/n|einen|eine|ein|eine\(n\))|we are looking for an?|nous recherchons un\(e\)|nous recherchons une?|buscamos una?)\s+([A-ZÄÖÜ0-9][^,.;:\n()]{1,70}?)\s*\((?:[mwdfahx])(?:\s*\/\s*[mwdfahx])+\)/u;
// "… Team in Basel": the first known town named after a preposition in the body.
const TOWN_AFTER = /\b(?:in|im|bei|at|à|en|nach)\s+([A-ZÄÖÜ][\p{L}-]+(?:\s[A-ZÄÖÜ][\p{L}-]+)?)/gu;

function cleanLines(text: string) {
  return text.replace(MD_LINK, "$1").split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** The labelled workplace ("Anstellungsort: Basel", or the label on its own line followed by the town); null when not stated. */
export function statedWorkplace(lines: string[]): string | null {
  for (let index = 0; index < lines.length; index++) {
    const label = lines[index].match(WORKPLACE_LABEL);
    if (!label) continue;
    // "Standort"/"Location" are also ordinary words: they only count as a label with a colon.
    if (!STRONG_WORKPLACE_LABEL.test(lines[index]) && !lines[index].includes(":")) continue;
    const value = (label[1].trim() || lines[index + 1] || "").replace(/\s*[;|·•].*$/, "").trim();
    if (!value || value.length > 60) continue;
    const town = placeOf(value);
    if (town) return /,\s?[A-Z]{2}$/.test(value) ? value : town.name;
  }
  return null;
}

/** Labelled workplace in a pasted posting text, or null. */
export function workplaceInText(text: string): string | null {
  return statedWorkplace(cleanLines(text.slice(0, MAX_POSTING_TEXT)));
}

/** The vacancy link inside the copied text (portal links carry the job id, e.g. Indeed jk/fromjk). */
export function portalUrlInText(text: string): string | null {
  const urls = [...text.matchAll(MD_LINK)].map((m) => m[2]).concat(text.match(URL_RE) ?? []);
  for (const href of urls) {
    const portal = canonicalPortalUrl(href.replace(/[.,;]+$/, ""));
    if (portal) return portal.url;
  }
  return null;
}

/**
 * Editable draft from the text of a job page copied by the user (portals that block automatic reading,
 * e.g. Indeed). Only what the text states is used; the user confirms every field.
 */
export function draftFromPostingText(input: string): JobDraft {
  const text = input.slice(0, MAX_POSTING_TEXT);
  const lines = cleanLines(text);
  // A title stated with a gender marker in the body wins over a heading-like first line; otherwise the first
  // line that is not chrome, a section heading or a sentence.
  const bodyTitle = text.match(BODY_TITLE)?.[1]?.trim() ?? null;
  const looksLikeTitle = (line: string) => !NOISE.test(line) && !LOGO.test(line) && !SALARY.test(line) && !COMPANY_PLACE.test(line) && !SECTION_HEADING.test(line) && !isSentence(line) && !/^https?:/i.test(line) && line.length <= 160;
  const firstIndex = lines.findIndex(looksLikeTitle);
  // Only lines before the first section heading can be the title (after it comes the body text).
  const firstHeading = lines.findIndex((line) => SECTION_HEADING.test(line) || DESCRIPTION_HEADINGS.test(line));
  const headerTitle = firstIndex >= 0 && (firstHeading < 0 || firstIndex < firstHeading) ? firstIndex : -1;
  const titleIndex = headerTitle >= 0 ? headerTitle : bodyTitle ? lines.findIndex((line) => line.includes(bodyTitle)) : -1;
  const title = headerTitle >= 0 ? lines[headerTitle] : bodyTitle ?? "";

  // Company: a portal company link (Indeed /cmp/), else the first plain line after the title.
  const cmp = [...text.matchAll(MD_LINK)].find((m) => /\/cmp\/|\/company\/|\/firmen\/|\/unternehmen\//i.test(m[2]));
  const header = lines.slice(titleIndex + 1, titleIndex + 6);
  const companyPlace = header.map((line) => line.match(COMPANY_PLACE)).find(Boolean) ?? null;
  const after = header.filter((line) => !NOISE.test(line) && !SALARY.test(line) && !PLACE.test(line) && !WORKLOAD.test(line) && line.length <= 80);
  const logoCompany = lines.slice(0, Math.max(titleIndex, 0) + 6).map((line) => line.match(LOGO)?.[1]?.trim()).find(Boolean);
  const aboutCompany = lines.map((line) => line.match(ABOUT_COMPANY)?.[1]?.trim()).find((name) => name && !NOT_A_COMPANY.test(name) && name.split(" ").length <= 6);
  const headerCompany = headerTitle >= 0 ? after.filter((line) => !LOGO.test(line) && !SECTION_HEADING.test(line) && !isSentence(line))[0] : undefined;
  const company = (cmp?.[1].trim() || companyPlace?.[1].trim() || logoCompany || headerCompany || aboutCompany || "").slice(0, 300);

  // Header town: a known Swiss/Liechtenstein town on its own line ("Zurich"; a trailing "AG"/"ZH" is
  // ignored so "Muster AG" is never Aarau). The full postal address is kept apart for the letter.
  const address = addressFrom(text);
  const headerTown = lines.slice(0, 15).filter((line) => line.length <= 40).map((line) => placeOf(line.replace(/\b\d{2,3}\s*%.*$/, "").replace(/[\s,]+[A-Z]{2}\s*$/, ""))?.name).find(Boolean);
  const postalLine = address?.at(-1) ?? "";
  const companyAddress = address ? [...address.slice(0, -1), postalLine.replace(/^(CH|FL)-/, "")].join(", ") : null;
  const addressTown = address ? placeOf(postalLine.replace(/^(CH|FL)-\d{4}\s+/, ""))?.name : undefined;
  // Workplace: the labelled one first, then a "Basel, BS" line, the header town, and only then the postal address town.
  const bodyTown = [...text.matchAll(TOWN_AFTER)].map((m) => placeOf(m[1])?.name).find(Boolean);
  const place = statedWorkplace(lines) ?? companyPlace?.[2] ?? lines.map((line) => line.match(PLACE)?.[1]).find(Boolean) ?? headerTown ?? addressTown ?? bodyTown ?? "";
  // Header chips ("80 – 100%", "Pensum: 60%"), not sentences of the text ("SLA über 95% …").
  const headerText = lines.slice(0, 15).filter((line) => line.length <= 40 && !/[.!?]$/.test(line)).join(" ");
  const bodyWorkload = text.match(WORKLOAD_IN_BODY)?.slice(1).find(Boolean) ?? null;
  const workload = ((title.match(WORKLOAD) ?? headerText.match(WORKLOAD))?.[1] ?? bodyWorkload)?.replace(/\s+/g, "") ?? null;

  // Prefer the "full description" heading; portals repeat a short "Stellenbeschreibung" tab label above it.
  const full = lines.findIndex((line) => /^(vollständige stellenbeschreibung|full job description)\s*:?$/i.test(line));
  const descStart = full >= 0 ? full : lines.findIndex((line, index) => index > titleIndex && DESCRIPTION_HEADINGS.test(line));
  // A title read from the body (no header) keeps the whole text as description.
  const bodyLines = (descStart >= 0 ? lines.slice(descStart + 1) : headerTitle >= 0 ? lines.slice(titleIndex + 1) : lines).filter((line) => !NOISE.test(line) && !DESCRIPTION_HEADINGS.test(line) && !PLACE.test(line) && !COMPANY_PLACE.test(line) && !LOGO.test(line));
  const description = bodyLines.join("\n");
  const flat = description.replace(/\s+/g, " ").trim();

  return {
    url: portalUrlInText(text),
    title: title.slice(0, 300),
    company,
    location: place.slice(0, 300),
    companyAddress: companyAddress?.slice(0, 300) ?? null,
    workload,
    datePosted: null,
    summary: flat ? flat.slice(0, 2000) : null,
    skills: skillsInText(`${title} ${description}`).slice(0, 40),
    contact: contactFromPosting(description),
    quality: title && company ? "structured" : title ? "basic" : "none",
  };
}

const GENERIC_TITLE_WORDS = new Set(["genders", "gender", "alle", "all", "100", "80", "60", "junior", "senior", "professional"]);
/**
 * Guard against pasting the wrong posting: most meaningful words of the saved title must appear in
 * the pasted text (accents, case and gender suffixes ignored).
 */
export function titleAppearsInText(position: string, text: string) {
  const norm = (value: string) => ` ${normalizeText(value)} `;
  const words = normalizeText(position.replace(/\((?:m|w|d|f|a|h|x)(?:\s*\/\s*(?:m|w|d|f|a|h|x))*\)|\d{2,3}\s*[-–]\s*\d{2,3}\s*%|\d{2,3}\s*%/gi, " "))
    .split(" ").filter((word) => word.length >= 4 && !GENERIC_TITLE_WORDS.has(word));
  if (!words.length) return true;
  const haystack = norm(text.slice(0, MAX_POSTING_TEXT));
  const found = words.filter((word) => haystack.includes(` ${word}`)).length;
  return found >= Math.ceil(words.length / 2);
}

// Short role acronyms in alert titles and how postings spell them out ("OT Engineer" ↔ "Operational Technology").
const ACRONYMS: Record<string, string> = {
  ot: "operational technology", ict: "information communication technology", it: "informatik",
  hr: "human resources", qa: "quality assurance", ux: "user experience", ui: "user interface",
  ki: "kunstliche intelligenz", ai: "artificial intelligence", ml: "machine learning",
};
const STOP = new Set(["und", "and", "der", "die", "das", "the", "for", "fur", "mit", "with", "von", "des", "et", "y", "de"]);

/** Share of the title's words (acronyms spelled out) that the text contains, 0..1. Word prefixes count ("engineer" in "engineering"). */
export function titleCoverage(title: string, text: string) {
  const cleaned = title.replace(/\((?:m|w|d|f|a|h|x)(?:\s*\/\s*(?:m|w|d|f|a|h|x))*\)|\d{2,3}\s*[-–]\s*\d{2,3}\s*%|\d{2,3}\s*%/gi, " ");
  const words = normalizeText(cleaned).split(" ").flatMap((word) => (ACRONYMS[word] ?? word).split(" "))
    .filter((word) => (word.length >= 3 || /\d/.test(word)) && !STOP.has(word));
  if (!words.length) return 0;
  const haystack = ` ${normalizeText(text)} `;
  return words.filter((word) => haystack.includes(` ${word}`)).length / words.length;
}

const LEGAL_FORM = /[,\s]+(?:ag|gmbh|sa|sàrl|sarl|ltd|llc|inc|kg|se|plc|s\.a\.|s\.l\.)\.?$/i;
/** Employer name without its legal form, for comparing "Bell Food Group" with "Bell Food Group AG". */
export const companyKey = (name: string) => normalizeText(name.trim().replace(LEGAL_FORM, ""));

/**
 * The user's own jobs of the pasted posting's employer, ranked by how well their title matches the text.
 * `best` is set only when one title clearly matches (≥ 75 % of its words, ahead of any other title).
 */
export function rankOwnJobs(text: string, draft: Pick<JobDraft, "title" | "company">, jobs: Omit<OwnJobMatch, "score">[]) {
  const key = companyKey(draft.company);
  const ranked = jobs
    .filter((job) => key && (companyKey(job.company).includes(key) || key.includes(companyKey(job.company))))
    .map((job) => ({ ...job, score: Math.max(titleCoverage(job.title, text), draft.title ? titleCoverage(job.title, draft.title) : 0) }))
    .sort((a, b) => b.score - a.score);
  const top = ranked[0];
  // Several rows with the same title (the same alert twice) are one vacancy.
  const rival = ranked.find((job) => normalizeText(job.title) !== normalizeText(top?.title ?? ""));
  const best = top && top.score >= 0.75 && (!rival || rival.score < top.score) ? top : null;
  return { matches: ranked.slice(0, 5), best };
}
