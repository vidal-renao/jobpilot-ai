import type { DocumentLocale } from "./language";

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}/g;
const PREFERRED = /(bewerbung|jobs?|career|karriere|recruit|hr|personal|talent|people|rh|empleo|candidat)/i;
const IGNORED = /(no-?reply|donotreply|privacy|datenschutz|support@|info@jobs\.ch|example\.)/i;

/** Application address written in the posting (prefers HR/jobs mailboxes). Null when none is stated. */
export function applicationEmailIn(text: string | null | undefined): string | null {
  const found = [...new Set((text ?? "").match(EMAIL) ?? [])].map((value) => value.replace(/\.$/, "").toLowerCase()).filter((value) => !IGNORED.test(value));
  return found.find((value) => PREFERRED.test(value.split("@")[0])) ?? found[0] ?? null;
}

export interface EmailDraftInput {
  locale: DocumentLocale;
  position: string;
  salutation: string;
  senderName: string;
  senderContact: string[];
}

const COPY: Record<DocumentLocale, { subject: (p: string) => string; lines: (p: string) => string[]; closing: string }> = {
  de: {
    subject: (p) => `Bewerbung als ${p}`,
    lines: (p) => [`gerne sende ich Ihnen meine Bewerbung als ${p}.`, "Im Anhang finden Sie mein Motivationsschreiben und meinen Lebenslauf.", "Über eine Einladung zu einem persönlichen Gespräch freue ich mich sehr."],
    closing: "Freundliche Grüsse",
  },
  en: {
    subject: (p) => `Application: ${p}`,
    lines: (p) => [`Please find attached my application for the ${p} position.`, "My cover letter and CV are attached.", "I would welcome the opportunity to discuss my application with you."],
    closing: "Kind regards",
  },
  es: {
    subject: (p) => `Candidatura: ${p}`,
    lines: (p) => [`Le envío mi candidatura para el puesto de ${p}.`, "Adjunto mi carta de presentación y mi CV.", "Quedo a su disposición para una entrevista."],
    closing: "Un saludo cordial",
  },
};

/** Short cover e-mail in the documents' language, from the letter's salutation and the CV contact data only. */
export function defaultEmail(input: EmailDraftInput) {
  const copy = COPY[input.locale];
  const salutation = /[,:]$/.test(input.salutation.trim()) ? input.salutation.trim() : `${input.salutation.trim()},`;
  const contact = input.senderContact.filter((line) => /@|\+?\d[\d\s/]{6,}/.test(line)).slice(0, 2);
  const body = [salutation, "", ...copy.lines(input.position), "", copy.closing, input.senderName, ...contact].join("\n");
  return { subject: copy.subject(input.position), body };
}
