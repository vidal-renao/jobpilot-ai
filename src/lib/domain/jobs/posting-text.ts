import { normalizeText } from "@/lib/catalogue/roles";
import { placeOf } from "@/lib/catalogue/places";
import { skillsInText } from "@/lib/domain/ingestion/email";
import { addressFrom, contactFromPosting } from "@/lib/domain/applications/letter";
import { canonicalPortalUrl, type JobDraft } from "./link-import";

export const MAX_POSTING_TEXT = 30_000;

const MD_LINK = /\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g;
const URL_RE = /https?:\/\/[^\s)<>"]+/g;
const WORKLOAD = /\b(\d{2,3}\s*(?:[-–]\s*\d{2,3}\s*)?%)/;
const PLACE = /^(?:(?:Homeoffice|Home office|Hybrid|Remote|Vor Ort|On-site)\s+in\s+)?([A-ZÄÖÜÉÈ][\p{L}.' -]{1,40},\s?[A-Z]{2})$/u;
const DESCRIPTION_HEADINGS = /^(vollständige stellenbeschreibung|stellenbeschreibung|full job description|job description|description du poste|descripción( del empleo)?|ihre aufgaben|about the role|overview)\s*:?$/i;
// Portal chrome copied with the page: buttons, ratings, salary placeholders, separators.
const NOISE = /^(jetzt bewerben|apply now|bewerben|postuler|solicitar|·|•|\d(?:[.,]\d)?|\d+(?:[.,]\d+)?\s*(?:sterne|stars)?|keine gehaltsinformationen angegeben|no salary information|homeoffice|home office|hybrid|remote|vor ort|vollzeit|teilzeit|festanstellung|full-time|part-time|stellenbeschreibung|job details|details zum job|\d{2,3}\s*%)$/i;

function cleanLines(text: string) {
  return text.replace(MD_LINK, "$1").split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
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
  const titleIndex = lines.findIndex((line) => !NOISE.test(line) && !/^https?:/i.test(line) && line.length <= 160);
  const title = titleIndex >= 0 ? lines[titleIndex] : "";

  // Company: a portal company link (Indeed /cmp/), else the first plain line after the title.
  const cmp = [...text.matchAll(MD_LINK)].find((m) => /\/cmp\/|\/company\/|\/firmen\/|\/unternehmen\//i.test(m[2]));
  const after = lines.slice(titleIndex + 1, titleIndex + 6).filter((line) => !NOISE.test(line) && !PLACE.test(line) && !WORKLOAD.test(line) && line.length <= 80);
  const company = (cmp?.[1].trim() || after[0] || "").slice(0, 300);

  // Place: "Zürich, ZH" style line, else a known Swiss/Liechtenstein town on its own in the header
  // ("Zurich"; a trailing "AG"/"ZH" is ignored so "Muster AG" is never Aarau); the full postal address wins when the text states it (used for the letter).
  const address = addressFrom(text);
  const headerTown = lines.slice(0, 15).filter((line) => line.length <= 40).map((line) => placeOf(line.replace(/\b\d{2,3}\s*%.*$/, "").replace(/[\s,]+[A-Z]{2}\s*$/, ""))?.name).find(Boolean);
  const place = address ? `${address[0]}, ${address[1].replace(/^(CH|FL)-/, "")}` : lines.map((line) => line.match(PLACE)?.[1]).find(Boolean) ?? headerTown ?? "";
  const headerText = lines.slice(0, 15).join(" ");
  const workload = (title.match(WORKLOAD) ?? headerText.match(WORKLOAD))?.[1]?.replace(/\s+/g, "") ?? null;

  // Prefer the "full description" heading; portals repeat a short "Stellenbeschreibung" tab label above it.
  const full = lines.findIndex((line) => /^(vollständige stellenbeschreibung|full job description)\s*:?$/i.test(line));
  const descStart = full >= 0 ? full : lines.findIndex((line, index) => index > titleIndex && DESCRIPTION_HEADINGS.test(line));
  const bodyLines = (descStart >= 0 ? lines.slice(descStart + 1) : lines.slice(titleIndex + 1)).filter((line) => !NOISE.test(line) && !DESCRIPTION_HEADINGS.test(line) && !PLACE.test(line));
  const description = bodyLines.join("\n");
  const flat = description.replace(/\s+/g, " ").trim();

  return {
    url: portalUrlInText(text),
    title: title.slice(0, 300),
    company,
    location: place.slice(0, 300),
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
