import { z } from "zod";
import type { ApplicationCv } from "./cv-builder";
import type { DocumentLocale } from "./language";

export const letterSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  salutation: z.string().trim().min(1).max(200),
  paragraphs: z.array(z.string().trim().min(1).max(2500)).min(1).max(8),
  closing: z.string().trim().min(1).max(200),
  signature: z.string().trim().min(1).max(200),
});
export type Letter = z.infer<typeof letterSchema>;

export interface LetterJob { position: string; company: string | null; location: string | null }

const joinList = (items: string[], and: string) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`);
const companyKnown = (company: string | null) => Boolean(company && !/not specified|no indicada|nicht angegeben/i.test(company));

/** The experience whose own text mentions most of the matched job skills; ties keep CV order (most recent first). */
export function mostRelevantExperience(cv: ApplicationCv, matchedSkills: string[]) {
  const scored = cv.experience.map((item, index) => {
    const text = `${item.title} ${item.bullets.join(" ")}`.toLowerCase();
    return { item, index, score: matchedSkills.filter((skill) => text.includes(skill.toLowerCase())).length };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored[0] ? { ...scored[0].item, latest: scored[0].index === 0 } : null;
}
const SELF_EMPLOYED = /freelance|selbstst|self-employed|aut[oó]nomo/i;

/** Experience sentence that stays true: "most recently" only for the latest role, freelance phrased as such. */
function experienceSentence(locale: DocumentLocale, e: NonNullable<ReturnType<typeof mostRelevantExperience>>, proof: string[]) {
  const list = proof.map((b) => `– ${b}`).join("\n");
  const own = SELF_EMPLOYED.test(e.company);
  const leads = {
    de: { own: `Derzeit arbeite ich selbstständig als ${e.title}.`, latest: `Zuletzt war ich als ${e.title} bei ${e.company} tätig.`, other: `Besonders relevant ist meine Erfahrung als ${e.title} bei ${e.company}.`, examples: "Einige Beispiele aus dieser Tätigkeit:" },
    en: { own: `I currently work as a freelance ${e.title}.`, latest: `Most recently I worked as ${e.title} at ${e.company}.`, other: `Particularly relevant is my experience as ${e.title} at ${e.company}.`, examples: "A few examples from that role:" },
    es: { own: `Actualmente trabajo como autónomo: ${e.title}.`, latest: `Mi experiencia más reciente es como ${e.title} en ${e.company}.`, other: `Especialmente relevante es mi experiencia como ${e.title} en ${e.company}.`, examples: "Algunos ejemplos:" },
  }[locale];
  const lead = own && e.latest ? leads.own : e.latest ? leads.latest : leads.other;
  return proof.length ? `${lead} ${leads.examples}\n${list}` : lead;
}

/** "ICT Supporter (m/w/d) 80-100%" → "ICT Supporter": gender markers and workload do not belong in a letter. */
export function cleanPosition(position: string) {
  return position
    .replace(/\(\s*[mwdfhx]\s*(?:\/\s*[mwdfhx]\s*)+\)/gi, " ")
    .replace(/\b\d{2,3}\s*(?:-|–|bis)\s*\d{2,3}\s*%|\b\d{2,3}\s*%/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,;–-]+$/, "")
    .trim() || position.trim();
}

/**
 * Deterministic cover letter from fixed, human-sounding templates (DE/EN/ES) filled only with
 * facts already in the CV: role, the most relevant experience and two of its own bullet points,
 * the skills that literally match the ad, languages and availability. No AI, no invented claims.
 */
export function buildLetter(cv: ApplicationCv, job: LetterJob, matchedSkills: string[], locale: DocumentLocale): Letter {
  const relevant = mostRelevantExperience(cv, matchedSkills);
  const proof = relevant?.bullets.slice(0, 2) ?? [];
  const skills = matchedSkills.slice(0, 6);
  const langs = cv.languages.map((l) => `${l.name} (${l.level})`);
  const at = companyKnown(job.company) ? job.company! : null;
  const role = cv.person.title;
  const position = cleanPosition(job.position);

  if (locale === "de") {
    const paragraphs = [
      `mit grossem Interesse habe ich Ihre Ausschreibung als ${position}${at ? ` bei ${at}` : ""} gelesen. Die Stelle passt sehr gut zu meinem beruflichen Schwerpunkt: ${role}. Gerne bringe ich meine Erfahrung bei Ihnen ein.`,
      relevant ? experienceSentence("de", relevant, proof) : null,
      skills.length ? `Für diese Aufgabe bringe ich insbesondere Erfahrung mit ${joinList(skills, "und")} mit.` : null,
      langs.length ? `Sprachen: ${joinList(langs, "und")}.` : null,
      `${cv.person.availability ? `${cv.person.availability}. ` : ""}Gerne überzeuge ich Sie in einem persönlichen Gespräch davon, was ich zu Ihrem Team beitragen kann.`,
    ].filter((p): p is string => Boolean(p));
    return { subject: `Bewerbung als ${position}`, salutation: "Sehr geehrte Damen und Herren", paragraphs, closing: "Freundliche Grüsse", signature: cv.person.name };
  }
  if (locale === "en") {
    const paragraphs = [
      `I read your vacancy for the ${position} position${at ? ` at ${at}` : ""} with great interest. It is a very good match for my professional focus: ${role}. I would be glad to bring my experience to your team.`,
      relevant ? experienceSentence("en", relevant, proof) : null,
      skills.length ? `For this role I bring hands-on experience with ${joinList(skills, "and")}.` : null,
      langs.length ? `Languages: ${joinList(langs, "and")}.` : null,
      `${cv.person.availability ? `${cv.person.availability}. ` : ""}I would welcome the opportunity to discuss in person how I can contribute to your team.`,
    ].filter((p): p is string => Boolean(p));
    return { subject: `Application for ${position}`, salutation: "Dear Hiring Team,", paragraphs, closing: "Kind regards", signature: cv.person.name };
  }
  const paragraphs = [
    `He leído con mucho interés su oferta para el puesto de ${position}${at ? ` en ${at}` : ""}. Encaja muy bien con mi perfil profesional: ${role}. Me gustaría aportar mi experiencia a su equipo.`,
    relevant ? experienceSentence("es", relevant, proof) : null,
    skills.length ? `Para este puesto aporto experiencia práctica en ${joinList(skills, "y")}.` : null,
    langs.length ? `Idiomas: ${joinList(langs, "y")}.` : null,
    `${cv.person.availability ? `${cv.person.availability}. ` : ""}Me encantaría explicarles en una entrevista cómo puedo contribuir a su equipo.`,
  ].filter((p): p is string => Boolean(p));
  return { subject: `Candidatura: ${position}`, salutation: "Estimado equipo de selección:", paragraphs, closing: "Un cordial saludo", signature: cv.person.name };
}
