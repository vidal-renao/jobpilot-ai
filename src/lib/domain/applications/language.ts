import { normalizeText } from "@/lib/catalogue/roles";

export type DocumentLocale = "de" | "en" | "es";
export type DetectedLocale = DocumentLocale | "fr" | "it";

/**
 * Deterministic language guess for a job ad from its visible text (title + snippet).
 * Function words and gender markers weigh more than job titles, because Swiss German ads
 * often use English titles. Without a clear signal the Swiss default (German) is returned
 * with low confidence, and the user can switch it.
 */
const SIGNALS: Record<DetectedLocale, { strong: RegExp[]; words: string[] }> = {
  de: {
    strong: [/\((?:m|w|d|f)\s*\/\s*(?:m|w|d|f)(?:\s*\/\s*(?:m|w|d|f|x))?\)/i, /\b\d{2,3}\s*(?:-|–|bis)\s*\d{2,3}\s*%/],
    words: ["und", "mit", "fur", "wir", "sie", "ihre", "ihr", "der", "die", "das", "den", "bei", "als", "zur", "zum", "stelle", "mitarbeiter", "mitarbeiterin", "informatiker", "informatikerin", "techniker", "fachperson", "leiter", "sachbearbeiter", "kenntnisse", "erfahrung", "betreuung", "unterstutzung", "bereich", "abteilung", "verantwortlich", "unbefristet", "festanstellung"],
  },
  fr: {
    strong: [/\((?:h|f)\s*\/\s*(?:h|f)(?:\s*\/\s*x)?\)/i],
    words: ["et", "avec", "pour", "nous", "vous", "votre", "le", "la", "les", "des", "une", "du", "au", "collaborateur", "collaboratrice", "technicien", "technicienne", "ingenieur", "responsable", "informaticien", "poste", "equipe", "entreprise", "experience", "connaissances"],
  },
  en: {
    strong: [],
    words: ["and", "with", "for", "the", "we", "you", "your", "our", "of", "to", "in", "team", "role", "join", "looking", "experience", "skills", "responsibilities", "requirements", "permanent"],
  },
  it: {
    strong: [],
    words: ["con", "per", "noi", "il", "gli", "delle", "della", "nel", "collaboratore", "collaboratrice", "ingegnere", "tecnico", "esperienza", "conoscenze", "azienda", "squadra", "sviluppatore"],
  },
  es: {
    strong: [],
    words: ["y", "con", "para", "nosotros", "tu", "su", "el", "los", "las", "del", "una", "puesto", "empresa", "equipo", "experiencia", "conocimientos", "tecnico", "ingeniero"],
  },
};

const ENGLISH_TITLE_WORDS = new Set(["engineer", "engineering", "developer", "scientist", "algorithms", "architect", "analyst", "consultant", "researcher", "designer", "programmer"]);
const FRENCH_CANTONS = new Set(["GE", "VD", "NE", "JU"]);
const ITALIAN_CANTONS = new Set(["TI"]);
const FRENCH_CITIES = /\b(gen[eè]ve|geneva|genf|lausanne|neuch[aâ]tel|yverdon|montreux|vevey|nyon|delémont|delemont|la chaux-de-fonds)\b/i;
const ITALIAN_CITIES = /\b(lugano|bellinzona|locarno|mendrisio|chiasso)\b/i;

/** Language region of the published location ("Lugano, TI", "Lausanne"), used only when the text gives no signal. */
export function regionLanguage(location: string | null | undefined): DetectedLocale | null {
  if (!location) return null;
  const canton = location.match(/\b([A-Z]{2})\b\s*$/)?.[1];
  if ((canton && ITALIAN_CANTONS.has(canton)) || ITALIAN_CITIES.test(location)) return "it";
  if ((canton && FRENCH_CANTONS.has(canton)) || FRENCH_CITIES.test(location)) return "fr";
  return null;
}

export function detectJobLanguage(input: { position: string; summary?: string | null; location?: string | null }): { locale: DetectedLocale; confident: boolean } {
  const raw = `${input.position} ${input.summary ?? ""}`;
  const words = normalizeText(raw).split(" ");
  const scores = (Object.keys(SIGNALS) as DetectedLocale[]).map((locale) => {
    const signal = SIGNALS[locale];
    const strong = signal.strong.filter((pattern) => pattern.test(raw)).length * 3;
    const hits = words.filter((word) => signal.words.includes(word)).length;
    return { locale, score: strong + hits };
  }).sort((a, b) => b.score - a.score);
  const [best, second] = scores;
  if (best.score === 0) {
    const region = regionLanguage(input.location);
    if (region) return { locale: region, confident: false };
    // A title made only of English job vocabulary ("Software Engineer", "Data Scientist") usually means an English ad.
    const englishTitle = words.some((word) => ENGLISH_TITLE_WORDS.has(word));
    return { locale: englishTitle ? "en" : "de", confident: false };
  }
  return { locale: best.locale, confident: best.score >= 2 && best.score > second.score };
}

/** Documents exist in DE, EN and ES (the portfolio's languages); French and Italian ads get English documents. */
export function documentLocaleFor(detected: DetectedLocale): DocumentLocale {
  return detected === "fr" || detected === "it" ? "en" : detected;
}
