import type { DocumentLocale } from "@/lib/domain/applications/language";
import type { Contact } from "@/lib/domain/applications/letter";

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

export interface LetterRecipient { company: string | null; location: string | null; contact?: Contact | null }

/** Address block: company, "z. H." line only when the contact person is known, then street and place. */
export function recipientLines(locale: DocumentLocale, job: LetterRecipient, address?: string[]) {
  const contact = job.contact;
  const title = !contact || contact.gender === "x" ? "" : { de: contact.gender === "f" ? "Frau " : "Herr ", en: contact.gender === "f" ? "Ms " : "Mr ", es: contact.gender === "f" ? "Sra. " : "Sr. " }[locale];
  const attention = contact ? `${{ de: "z. H. ", en: "Attn: ", es: "A la atención de " }[locale]}${title}${contact.name}` : null;
  const company = job.company && !/not specified|no indicada|nicht angegeben/i.test(job.company) ? job.company : null;
  // The letter's own address lines win; otherwise the published place (never "Ubicación no indicada").
  const place = address?.length ? address : job.location && !/not specified|no indicada|nicht angegeben/i.test(job.location) ? [job.location] : [];
  return [company, attention, ...place].filter((v): v is string => Boolean(v));
}
