import { z } from "zod";
import type { DocumentLocale } from "./language";

/** Section labels per document language (same wording as the portfolio CV). */
export const CV_LABELS: Record<DocumentLocale, { profile: string; competencies: string; experience: string; knowledge: string; certifications: string; education: string; languages: string; other: string; present: string }> = {
  de: { profile: "Berufsprofil", competencies: "Kernkompetenzen", experience: "Berufserfahrung", knowledge: "Technische Kenntnisse", certifications: "Zertifizierungen & Weiterbildung", education: "Ausbildung", languages: "Sprachen", other: "Weitere Kenntnisse", present: "Heute" },
  en: { profile: "Professional profile", competencies: "Core competencies", experience: "Experience", knowledge: "Technical skills", certifications: "Certifications & training", education: "Education", languages: "Languages", other: "Other skills", present: "Present" },
  es: { profile: "Perfil profesional", competencies: "Competencias clave", experience: "Experiencia profesional", knowledge: "Conocimientos técnicos", certifications: "Certificaciones y cursos", education: "Formación", languages: "Idiomas", other: "Otros conocimientos", present: "Actualidad" },
};
const NATIVE: Record<DocumentLocale, string> = { de: "Muttersprache", en: "Native", es: "Lengua materna" };
const PASSIVE: Record<DocumentLocale, string> = { de: "Passives Verständnis", en: "Passive understanding", es: "Comprensión pasiva" };
const LOCALE_NAME: Record<DocumentLocale, string> = { de: "alemán", en: "inglés", es: "español" };

export const applicationCvSchema = z.object({
  version: z.literal(2),
  profileId: z.uuid(),
  locale: z.enum(["de", "en", "es"]),
  person: z.object({
    name: z.string(), title: z.string(), subtitle: z.string(), contact: z.array(z.string()), summary: z.string(),
    photoUrl: z.string().nullable(), availability: z.string().nullable(), footer: z.array(z.string()),
  }),
  labels: z.object({ profile: z.string(), competencies: z.string(), experience: z.string(), knowledge: z.string(), certifications: z.string(), education: z.string(), languages: z.string() }),
  competencies: z.array(z.string()),
  experience: z.array(z.object({ sourceId: z.string(), title: z.string(), company: z.string(), location: z.string(), period: z.string(), bullets: z.array(z.string()) })),
  knowledge: z.array(z.object({ area: z.string(), items: z.array(z.string()) })),
  certifications: z.array(z.object({ sourceId: z.string(), title: z.string(), detail: z.string() })),
  education: z.array(z.object({ sourceId: z.string(), title: z.string(), detail: z.string() })),
  languages: z.array(z.object({ sourceId: z.string(), name: z.string(), level: z.string() })),
});
export type ApplicationCv = z.infer<typeof applicationCvSchema>;

type Fields = Record<string, unknown>;
export interface CvSource {
  locale: DocumentLocale;
  person: { fullName: string; headline: string | null; summary: string | null; location: string | null; phone: string | null; contactEmail: string | null; linkedinUrl: string | null; portfolioUrl: string | null; githubUrl: string | null; photoUrl: string | null };
  profile: { id: string; targetRole: string | null; summary: string | null };
  work: { id: string; title: string; company: string; location: string | null; periodLabel: string | null; startDate: string | null; endDate: string | null; description: string | null; achievements: string[] }[];
  education: { id: string; degree: string | null; fieldOfStudy: string | null; institution: string | null; description: string | null }[];
  certifications: { id: string; name: string; issuingOrganization: string | null; issueDateLabel: string | null; issueDate: string | null }[];
  skills: { id: string; displayName: string; category: string | null }[];
  languages: { id: string; languageName: string; proficiency: string }[];
  /** Selected master ids in profile order. */
  selected: { work: string[]; education: string[]; certifications: string[]; skills: string[]; languages: string[] };
  /** Translations for `locale` (and es profile-only fields under profileBase). */
  translations: Map<string, Fields>;
  profileBase: Fields | null;
}

const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && Boolean(v.trim())) : null);
const display = (url: string | null) => url?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") ?? null;
const pick = <T extends { id: string }>(rows: T[], ids: string[]) => { const byId = new Map(rows.map((row) => [row.id, row])); return ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])); };

/**
 * Builds the job-specific CV purely from master data and stored translations. Nothing is
 * translated or generated here: a missing translation falls back to the master text and is
 * reported as a gap so the user can see it before sending.
 */
export function buildApplicationCv(src: CvSource): { cv: ApplicationCv; gaps: string[] } {
  const { locale } = src;
  const gaps: string[] = [];
  const labels = CV_LABELS[locale];
  const translated = (id: string, what: string): Fields | null => {
    const fields = src.translations.get(id) ?? null;
    if (!fields && locale !== "es") gaps.push(`Sin versión en ${LOCALE_NAME[locale]}: ${what}`);
    return fields;
  };
  const p = src.translations.get(src.profile.id) ?? (locale === "es" ? src.profileBase : null);
  if (!p && locale !== "es") gaps.push(`Sin versión en ${LOCALE_NAME[locale]}: título y resumen del perfil`);
  if (!src.person.photoUrl) gaps.push("CV sin foto: añade una foto en Datos personales o sincroniza el portfolio");

  const experience = pick(src.work, src.selected.work).map((w) => {
    const t = translated(w.id, `experiencia «${w.title}»`);
    const bullets = strings(t?.achievements) ?? (w.achievements.length ? w.achievements : (w.description ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean));
    return {
      sourceId: w.id, title: str(t?.title) ?? w.title, company: str(t?.company) ?? w.company, location: str(t?.location) ?? w.location ?? "",
      period: str(t?.period) ?? w.periodLabel ?? [w.startDate, w.endDate ?? labels.present].filter(Boolean).join(" – "), bullets,
    };
  });
  const groups = new Map<string, string[]>();
  for (const skill of pick(src.skills, src.selected.skills)) {
    const t = src.translations.get(skill.id);
    const area = str(t?.category) ?? skill.category ?? labels.other;
    groups.set(area, [...(groups.get(area) ?? []), str(t?.display_name) ?? skill.displayName]);
  }
  const certifications = pick(src.certifications, src.selected.certifications).map((c) => {
    const t = translated(c.id, `certificación «${c.name}»`);
    return { sourceId: c.id, title: str(t?.name) ?? c.name, detail: [str(t?.issuing_organization) ?? c.issuingOrganization, str(t?.issue_date_label) ?? c.issueDateLabel ?? c.issueDate].filter(Boolean).join(" · ") };
  });
  const education = pick(src.education, src.selected.education).map((e) => {
    const t = translated(e.id, `formación «${e.degree ?? e.institution ?? ""}»`);
    return { sourceId: e.id, title: str(t?.degree) ?? e.degree ?? e.fieldOfStudy ?? e.institution ?? "", detail: [str(t?.institution) ?? e.institution, str(t?.description) ?? e.description].filter(Boolean).join(" · ") };
  });
  const languages = pick(src.languages, src.selected.languages).map((l) => {
    const t = src.translations.get(l.id) ?? null;
    if (!t && locale !== "es") gaps.push(`Sin versión en ${LOCALE_NAME[locale]}: idioma «${l.languageName}»`);
    return { sourceId: l.id, name: str(t?.language_name) ?? l.languageName, level: str(t?.level) ?? (l.proficiency === "native" ? NATIVE[locale] : l.proficiency === "passive" ? PASSIVE[locale] : l.proficiency) };
  });
  const cv: ApplicationCv = {
    version: 2, profileId: src.profile.id, locale,
    person: {
      name: src.person.fullName,
      title: str(p?.target_role) ?? src.profile.targetRole ?? src.person.headline ?? "",
      subtitle: str(p?.specialties) ?? "",
      // Swiss applications: the town is enough ("Basel, Switzerland" → "Basel").
      contact: [src.person.location?.replace(/,\s*(Switzerland|Schweiz|Suisse|Svizzera|Suiza)\s*$/i, "") ?? null, src.person.phone, src.person.contactEmail, display(src.person.linkedinUrl), display(src.person.githubUrl)].filter((v): v is string => Boolean(v)),
      summary: str(p?.summary) ?? src.profile.summary ?? src.person.summary ?? "",
      photoUrl: src.person.photoUrl,
      availability: str(p?.availability),
      footer: [str(p?.residency), str(p?.license), str(p?.commitment)].filter((v): v is string => Boolean(v)),
    },
    labels: { profile: labels.profile, competencies: labels.competencies, experience: labels.experience, knowledge: labels.knowledge, certifications: labels.certifications, education: labels.education, languages: labels.languages },
    competencies: strings(p?.competencies) ?? [],
    experience,
    knowledge: [...groups.entries()].map(([area, items]) => ({ area, items })),
    certifications, education, languages,
  };
  if (!cv.experience.length) gaps.push("El perfil no tiene experiencias seleccionadas");
  return { cv: applicationCvSchema.parse(cv), gaps };
}
