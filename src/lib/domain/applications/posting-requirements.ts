/**
 * What a posting states about the contract, the languages it requires, the environment (sector) it
 * values and tools it names that the matcher does not score. Everything here only *warns* the user
 * or *selects* existing facts: nothing is ever claimed on the user's behalf.
 */
import { workloadMax } from "@/lib/catalogue/places";

// ── Contract type ────────────────────────────────────────────────────────────────────────────
// "unbefristet" (permanent) must never count as "befristet" (fixed-term).
const TEMPORARY = /(?<!un)befristet\w*|\btempor(?:är|aer|ary|al)\w*|\bfixed[- ]term\b|\bzeitlich begrenzt\w*|\b(?:mutterschafts|eltern\w*|schwangerschafts)vertretung\b|\bmaternity cover\b|\binterim\b|\bcontrato temporal\b|\b(?:befristet auf|dauer:?|duration:?|duraci[oó]n:?|für|for|por)\s+(?:\d{1,2}|ein(?:e|en)?|one|un|una)\s+(?:monate?n?|months?|meses?|jahre?|years?|años?)\b/i;
const PART_TIME = /\bteilzeit\b|\bpart[- ]time\b|\btiempo parcial\b|\bmedia jornada\b/i;
const PENSUM = /\b(\d{2,3}\s*(?:[-–]\s*\d{2,3}\s*)?%)/;

export interface ContractTerms { temporary: string | null; partTime: string | null }

/** The ad's own words for a fixed-term or part-time job (null when it states neither). */
export function contractTerms(text: string, workload: string | null = null): ContractTerms {
  const temporary = text.match(TEMPORARY)?.[0]?.trim() ?? null;
  const pensum = workload ?? text.match(PENSUM)?.[1]?.replace(/\s+/g, "") ?? null;
  const max = workloadMax(pensum);
  const partTime = max !== null && max < 80 ? pensum : text.match(PART_TIME)?.[0] ?? null;
  return { temporary, partTime };
}

/** Availability segments that state a permanent / full-time search ("Gesucht: Festanstellung 80–100 %"). */
export const PERMANENT_SEGMENT = /festanstellung|permanent|puesto fijo|\d{2,3}\s*[–-]\s*\d{2,3}\s*%/i;

/** The portfolio's availability line without the segments the ad contradicts (segments kept whole). */
export function availabilityFor(availability: string | null, terms: ContractTerms) {
  if (!availability || (!terms.temporary && !terms.partTime)) return availability;
  const kept = availability.split(" · ").filter((segment) => !PERMANENT_SEGMENT.test(segment));
  return kept.length ? kept.join(" · ") : null;
}

// ── Languages ────────────────────────────────────────────────────────────────────────────────
export type LanguageKey = "de" | "en" | "fr" | "it" | "es" | "pt";
const LANGUAGE_NAMES: Record<LanguageKey, RegExp> = {
  de: /\b(?:deutsch\w*|german|allemand|tedesco|alem[aá]n)\b/i,
  en: /\b(?:englisch\w*|english|anglais|inglese|ingl[eé]s)\b/i,
  fr: /\b(?:französisch\w*|franzoesisch\w*|french|fran[cç]ais|francese|franc[eé]s)\b/i,
  it: /\b(?:italienisch\w*|italian|italien|italiano)\b/i,
  es: /\b(?:spanisch\w*|spanish|espagnol|spagnolo|español|espanol)\b/i,
  pt: /\b(?:portugiesisch\w*|portuguese|portugais|portoghese|portugu[eé]s)\b/i,
};
export const LANGUAGE_LABEL: Record<LanguageKey, string> = { de: "Alemán", en: "Inglés", fr: "Francés", it: "Italiano", es: "Español", pt: "Portugués" };
const OPTIONAL = /von vorteil|wünschenswert|wuenschenswert|ein plus|is a plus|an advantage|nice to have|preferred|desirable|deseable|se valora|valorable|idealerweise|ideally/i;
const CEFR = /\b([ABC][12])\b/;
const WORD_LEVELS: [RegExp, number][] = [
  [/muttersprach\w*|native|mother tongue|lengua materna|nativo/i, 6],
  [/verhandlungssicher\w*|business fluent|fliessend|fließend|fluent|fluency|courant|sehr gute?|excellent|proficient|perfekt\w*|stilsicher\w*|fluido|dominio/i, 5],
  [/gute?\s+(?:deutsch|englisch|französisch|italienisch|spanisch|kenntnisse)|good (?:knowledge|command|skills)|working knowledge|buen nivel|bonnes connaissances/i, 4],
  [/grundkenntnisse|basic|basis\w*|b[aá]sico|notions/i, 2],
];
const LEVEL_OF: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const LEVEL_NAME = ["", "A1", "A2", "B1", "B2", "C1", "C2"];
const PASSIVE = /pasiv|passive|passiv|verständnis|comprensi/i;
const NATIVE = /native|mother tongue|muttersprache|lengua materna|nativo/i;

export interface LanguageRequirement { key: LanguageKey; level: number; optional: boolean; wording: string }

/** Languages the ad asks for, with the level it states (CEFR or words), read sentence by sentence. */
export function languageRequirements(text: string): LanguageRequirement[] {
  const found = new Map<LanguageKey, LanguageRequirement>();
  for (const sentence of text.split(/(?<=[.!?;•\n])\s+|\s+[•·]\s+/)) {
    const keys = (Object.keys(LANGUAGE_NAMES) as LanguageKey[]).filter((key) => LANGUAGE_NAMES[key].test(sentence));
    if (!keys.length) continue;
    const cefr = sentence.match(CEFR)?.[1];
    const level = cefr ? LEVEL_OF[cefr] : WORD_LEVELS.find(([re]) => re.test(sentence))?.[1] ?? 0;
    if (!level) continue; // A language named without any level ("German-speaking team") is not a requirement.
    const optional = OPTIONAL.test(sentence);
    for (const key of keys) {
      const previous = found.get(key);
      if (!previous || (previous.optional && !optional) || level > previous.level) found.set(key, { key, level, optional, wording: sentence.trim().slice(0, 160) });
    }
  }
  return [...found.values()];
}

/** Numeric level of a portfolio language entry: native 6, CEFR as stated, passive understanding 0.5. */
export function portfolioLevel(level: string) {
  if (NATIVE.test(level)) return 6;
  const cefr = level.match(CEFR)?.[1];
  if (cefr) return LEVEL_OF[cefr];
  return PASSIVE.test(level) ? 0.5 : 0;
}

export const languageKeyOf = (name: string) =>
  (Object.keys(LANGUAGE_NAMES) as LanguageKey[]).find((key) => LANGUAGE_NAMES[key].test(name)) ?? null;

/** One review line per required language the portfolio does not reach. Never changes the documents. */
export function languageWarnings(requirements: LanguageRequirement[], profile: { name: string; level: string }[]) {
  return requirements.flatMap((req) => {
    const own = profile.find((language) => languageKeyOf(language.name) === req.key);
    const ownLevel = own ? portfolioLevel(own.level) : 0;
    if (ownLevel >= req.level) return [];
    const asked = `${LANGUAGE_LABEL[req.key]} ${req.level >= 6 ? "nativo" : `${LEVEL_NAME[req.level]}${req.level === 5 && !CEFR.test(req.wording) ? " (fluido)" : ""}`}`;
    const has = own ? `tu portfolio dice: ${own.level}` : "tu portfolio no lo incluye";
    return [`Idioma: el anuncio ${req.optional ? "valora" : "pide"} ${asked} y ${has}. Decide antes de enviar; la carta no dice más que el portfolio.`];
  });
}

// ── Environment / sector ─────────────────────────────────────────────────────────────────────
export type Sector = "finance" | "pharma" | "health" | "telecom" | "public" | "retail" | "logistics";
// German compounds: "Privatbank" counts, "Datenbank" (database) never does.
const SECTORS: Record<Sector, { ad: RegExp; own: RegExp }> = {
  finance: {
    ad: /\b(?:(?:privat|kantonal|gross|groß|landes|staats|retail|private|investment|universal)?bank(?:en|ing|wesen|sektor|umfeld|s)?|finanzbranche|finanzdienstleist\w*|finanzinstitut\w*|financial services|finance industry|versicherung\w*|insurance|fintech|banca|seguros?)\b/i,
    own: /\b(?:(?:privat|kantonal|gross|groß|landes|staats|retail|private|investment|universal)?bank(?:en|ing|wesen|sektor|umfeld|s)?|banca|banco|finanz\w*|financial|versicherung\w*|insurance|seguros?)\b/i,
  },
  pharma: { ad: /\b(?:pharma\w*|life sciences?|biotech\w*|gxp|farmac[eé]utic\w*)\b/i, own: /\b(?:pharma\w*|life sciences?|biotech\w*|farmac[eé]utic\w*)\b/i },
  health: { ad: /\b(?:spital\w*|hospital\w*|klinik\w*|healthcare|gesundheitswesen|sanidad|salud)\b/i, own: /\b(?:spital\w*|hospital\w*|klinik\w*|cl[ií]nica\w*|healthcare|gesundheit\w*|sanidad|salud)\b/i },
  telecom: { ad: /\b(?:telekom\w*|telecom\w*|telco|telekommunikation\w*|telecomunicaci\w*)\b/i, own: /\b(?:telekom\w*|telecom\w*|telco|telecomunicaci\w*|vodafone|swisscom|sunrise|salt|telef[oó]nica|movistar|orange)\b/i },
  public: { ad: /\b(?:öffentliche[nr]? (?:verwaltung|hand|sektor)|public sector|public administration|kantonale?\w*|gemeindeverwaltung|administraci[oó]n p[uú]blica)\b/i, own: /\b(?:kanton\w*|gemeinde\w*|stadtverwaltung|ayuntamiento|administraci[oó]n p[uú]blica|public sector|government)\b/i },
  retail: { ad: /\b(?:detailhandel|einzelhandel|retail|comercio minorista)\b/i, own: /\b(?:detailhandel|einzelhandel|retail|mediamarkt|migros|coop|comercio)\b/i },
  logistics: { ad: /\b(?:logistik\w*|logistics|log[ií]stica|supply chain)\b/i, own: /\b(?:logistik\w*|logistics|log[ií]stica|supply chain)\b/i },
};

/** Sectors (environments) the posting itself names. */
export const adSectors = (text: string) => (Object.keys(SECTORS) as Sector[]).filter((sector) => SECTORS[sector].ad.test(text));

/** True when a CV line (company, title, achievements) literally states one of these sectors. */
export const statesSector = (text: string, sectors: Sector[]) => sectors.some((sector) => SECTORS[sector].own.test(text));

// ── Tools the ad names that the matcher does not score (warning only) ───────────────────────
/** Closed list: reported only as gaps when the profile does not literally mention them. Never matched, never claimed. */
const GAP_ONLY: { label: string; pattern: RegExp }[] = [
  { label: "Imaging / OS-Deployment", pattern: /\b(?:imaging|image deployment|os[- ]deployment|betriebssystem-?verteilung|client-?deployment|re-?imag\w*)\b/i },
  { label: "MDT", pattern: /\bMDT\b/ },
  { label: "USMT", pattern: /\bUSMT\b/ },
  { label: "SCCM / MECM", pattern: /\b(?:SCCM|MECM|ConfigMgr|Configuration Manager)\b/ },
  { label: "Asset Management / CMDB", pattern: /\b(?:(?:it[- ])?asset[- ]?management|inventarisierung|inventory management|CMDB)\b/i },
  { label: "Antivirus / Endpoint Protection", pattern: /\b(?:anti-?virus|virenschutz|endpoint protection|endpoint security|EDR|defender for endpoint)\b/i },
  { label: "Citrix", pattern: /\bcitrix\b/i },
  { label: "SAP", pattern: /\bSAP\b/ },
  { label: "VoIP / Telefonie", pattern: /\b(?:voip|telefonie|telephony|3cx)\b/i },
  { label: "Jamf", pattern: /\bjamf\b/i },
  { label: "Relution", pattern: /\brelution\b/i },
  { label: "Software-Verteilung / Paketierung", pattern: /\b(?:softwareverteilung|software-verteilung|software distribution|paketierung|packaging|msi)\b/i },
  { label: "Veeam", pattern: /\bveeam\b/i },
];

/** Tools the posting names, outside the scored catalogue, that the profile text does not mention. */
export function unscoredGaps(adText: string, profileText: string) {
  return GAP_ONLY.filter(({ pattern }) => pattern.test(adText) && !pattern.test(profileText)).map(({ label }) => label);
}
