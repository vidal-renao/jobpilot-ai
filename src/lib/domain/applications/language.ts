import { normalizeText } from "@/lib/catalogue/roles";

export type DocumentLocale = "de" | "en" | "es";
export type DetectedLocale = DocumentLocale | "fr";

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
  es: {
    strong: [],
    words: ["y", "con", "para", "nosotros", "tu", "su", "el", "los", "las", "del", "una", "puesto", "empresa", "equipo", "experiencia", "conocimientos", "tecnico", "ingeniero"],
  },
};

export function detectJobLanguage(input: { position: string; summary?: string | null }): { locale: DetectedLocale; confident: boolean } {
  const raw = `${input.position} ${input.summary ?? ""}`;
  const words = normalizeText(raw).split(" ");
  const scores = (Object.keys(SIGNALS) as DetectedLocale[]).map((locale) => {
    const signal = SIGNALS[locale];
    const strong = signal.strong.filter((pattern) => pattern.test(raw)).length * 3;
    const hits = words.filter((word) => signal.words.includes(word)).length;
    return { locale, score: strong + hits };
  }).sort((a, b) => b.score - a.score);
  const [best, second] = scores;
  if (best.score === 0) return { locale: "de", confident: false };
  return { locale: best.locale, confident: best.score >= 2 && best.score > second.score };
}

/** Documents exist in DE, EN and ES (the portfolio's languages); French ads get English documents. */
export function documentLocaleFor(detected: DetectedLocale): DocumentLocale {
  return detected === "fr" ? "en" : detected;
}
