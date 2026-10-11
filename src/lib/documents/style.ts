import type { DocumentLocale } from "@/lib/domain/applications/language";

/** Swiss corporate palette shared with the portfolio CV (petroleum blue). */
export const COLORS = { navy: "#0F4D67", navyDark: "#155A76", accent: "#155A76", pale: "#DCEEF8", text: "#1B2430", muted: "#55606E" } as const;

const INTL: Record<DocumentLocale, string> = { de: "de-CH", en: "en-GB", es: "es-ES" };

/** "Basel, 11. Oktober 2026" — city is the first part of the CV location. */
export function letterDate(locale: DocumentLocale, location: string, now = new Date()) {
  const city = location.split(",")[0]?.trim();
  const date = new Intl.DateTimeFormat(INTL[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(now);
  return city ? `${city}, ${date}` : date;
}

export const fileName = (kind: "CV" | "Letter", name: string, locale: DocumentLocale, ext: "pdf" | "docx") => {
  const label = kind === "CV" ? "CV" : { de: "Motivationsschreiben", en: "Cover_Letter", es: "Carta" }[locale];
  return `${name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_")}_${label}_${locale.toUpperCase()}.${ext}`;
};
