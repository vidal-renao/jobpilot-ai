import { createHash } from "node:crypto";
import { normalizeText } from "@/lib/catalogue/roles";
import { normalizeSkillName } from "@/lib/domain/career-profile/skill-name";
import type { CareerLocaleData, CareerProfile, PortfolioLocale, PortfolioVariant } from "@/lib/validations/portfolio";

/**
 * Pure planner for the portfolio → Master Career Profile sync. It never invents values: every
 * field is copied from the portfolio (the user's own text) or kept from the existing row.
 * Rule: a row is rewritten only while it still equals what the previous sync wrote (external_hash).
 */
export const BASE_LOCALE: PortfolioLocale = "es";
const TRANSLATED: PortfolioLocale[] = ["de", "en"];

export interface Keyed { id: string; external_key: string | null; external_hash: string | null; created_at: string; updated_at: string; deleted_at: string | null }
export interface WorkRow extends Keyed { company: string; title: string; location: string | null; period_label: string | null; start_date: string | null; end_date: string | null; description: string | null; achievements: string[] }
export interface EducationRow extends Keyed { institution: string | null; degree: string | null; field_of_study: string | null; start_date: string | null; end_date: string | null; description: string | null }
export interface CertificationRow extends Keyed { name: string; issuing_organization: string | null; issue_date: string | null; issue_date_label: string | null }
export interface LanguageRow extends Keyed { language_name: string; proficiency: string }
export interface ProfileRow extends Keyed { name: string; target_role: string | null; summary: string | null }
export interface SkillRow { id: string; normalized_name: string }
export interface CurrentState { work: WorkRow[]; education: EducationRow[]; certifications: CertificationRow[]; languages: LanguageRow[]; profiles: ProfileRow[]; skills: SkillRow[] }

type Kind = "work" | "education" | "certifications" | "languages";
type TranslationTable = "master_work_experiences" | "master_education" | "master_certifications" | "master_skills" | "master_languages" | "professional_profiles";
export interface RowOp { id: string; insert: boolean; write_values: boolean; external_key: string; external_hash: string | null; values: Record<string, unknown> }
export interface SyncPlan {
  work: RowOp[]; education: RowOp[]; certifications: RowOp[]; languages: RowOp[];
  skills: { id: string; values: { display_name: string; normalized_name: string; slug: string; category: string } }[];
  profiles: Omit<RowOp, "insert">[];
  selections: { kind: Kind | "skills"; profile_id: string; master_id: string; display_order: number }[];
  translations: { record_table: TranslationTable; record_id: string; locale: PortfolioLocale; fields: Record<string, unknown> }[];
  photo_url: string | null;
  link: { source_url: string; content_hash: string; report: SyncReport };
}
export interface SyncReport {
  added: number; updated: number; unchanged: number; translations: number; skillsAdded: number;
  conflicts: { kind: string; label: string }[];
  removed: { kind: string; label: string }[];
  unmappedVariants: PortfolioVariant[];
  /** Synced items the user deleted in the app: never re-added. */
  dismissed: number;
}

const sortKeys = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(sortKeys)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, sortKeys(v)]))
      : value;
export const hashValues = (values: Record<string, unknown>) => createHash("sha256").update(JSON.stringify(sortKeys(values))).digest("hex");

const firstYear = (...values: (string | null)[]) => values.map((v) => v?.match(/\b(19|20)\d{2}\b/)?.[0]).find(Boolean) ?? null;
const companyToken = (company: string) => normalizeText(company).split(" ").find((word) => word.length >= 3) ?? "";
const acronym = (title: string | null) => title?.match(/\(([A-Z]{2,10})\)/)?.[1] ?? null;
const same = (a: string | null | undefined, b: string | null | undefined) => normalizeText(a ?? "") === normalizeText(b ?? "") && Boolean(a);
const untouched = (row: Keyed) => Math.abs(new Date(row.updated_at).getTime() - new Date(row.created_at).getTime()) < 1000;

/** "IES Pablo Serrano · Zaragoza · Finalizado 2011" → institution + rest. A single segment is a description only. */
export function splitEducationDetail(detail: string) {
  const parts = detail.split(" · ").map((part) => part.trim()).filter(Boolean);
  return parts.length >= 2 ? { institution: parts[0], description: parts.slice(1).join(" · ") } : { institution: null, description: detail };
}
/** "BIG School · MoureDev · 2026" → organisation + date label (the last segment holding a year). */
export function splitCertificationDetail(detail: string) {
  const parts = detail.split(" · ").map((part) => part.trim()).filter(Boolean);
  const dated = parts.length > 1 && /\b(19|20)\d{2}\b/.test(parts.at(-1) ?? "") ? parts.at(-1)! : null;
  const org = (dated ? parts.slice(0, -1) : parts).join(" · ");
  return { issuing_organization: org || null, issue_date_label: dated };
}
/** CEFR level from the portfolio label; mother-tongue labels map to "native". */
export function proficiencyOf(level: string) {
  const cefr = level.match(/\b([ABC][12])\b/)?.[1];
  if (cefr) return cefr;
  if (/pasiv|passive|passiv|verständnis|comprensi/i.test(level)) return "passive";
  return /materna|mother tongue|muttersprache|native|nativ/i.test(level) ? "native" : null;
}

const workValues = (e: CareerLocaleData["experience"][number]) => ({
  company: e.company, title: e.title, location: e.location, period_label: e.period, description: null, achievements: e.highlights, start_date: null, end_date: null,
});
const workShape = (r: WorkRow) => ({ company: r.company, title: r.title, location: r.location, period_label: r.period_label, description: r.description, achievements: r.achievements, start_date: r.start_date, end_date: r.end_date });
const educationValues = (e: CareerLocaleData["education"][number]) => ({ degree: e.title, ...splitEducationDetail(e.detail), field_of_study: null, start_date: null, end_date: null });
const educationShape = (r: EducationRow) => ({ degree: r.degree, institution: r.institution, description: r.description, field_of_study: r.field_of_study, start_date: r.start_date, end_date: r.end_date });
const certificationValues = (c: CareerLocaleData["certifications"][number]) => ({ name: c.title, ...splitCertificationDetail(c.detail) });
const certificationShape = (r: CertificationRow) => ({ name: r.name, issuing_organization: r.issuing_organization, issue_date_label: r.issue_date_label });
const languageShape = (r: LanguageRow) => ({ language_name: r.language_name, proficiency: r.proficiency });
const profileShape = (r: ProfileRow) => ({ target_role: r.target_role, summary: r.summary });

interface Reconciled { op: RowOp | null; id: string; status: "added" | "updated" | "unchanged" | "conflict" }

/** Decide insert / rewrite / adopt / conflict for one portfolio item against the existing rows. */
function reconcile<R extends Keyed>(key: string, values: Record<string, unknown>, rows: R[], claimed: Set<string>, shape: (row: R) => Record<string, unknown>, matches: (row: R) => boolean, newId: () => string): Reconciled {
  const next = hashValues(values);
  const keyed = rows.find((row) => row.external_key === key);
  const candidate = keyed ?? rows.find((row) => !row.external_key && !claimed.has(row.id) && matches(row));
  if (!candidate) {
    const id = newId();
    return { id, status: "added", op: { id, insert: true, write_values: true, external_key: key, external_hash: next, values } };
  }
  claimed.add(candidate.id);
  const current = hashValues(shape(candidate));
  const base = { id: candidate.id, insert: false, external_key: key, values };
  if (current === next) {
    const settled = candidate.external_key === key && candidate.external_hash === next;
    return { id: candidate.id, status: "unchanged", op: settled ? null : { ...base, write_values: false, external_hash: next } };
  }
  // Still exactly what the last sync wrote (or never edited since the original import): safe to rewrite.
  const safe = keyed ? keyed.external_hash === current : untouched(candidate);
  if (safe) return { id: candidate.id, status: "updated", op: { ...base, write_values: true, external_hash: next } };
  return { id: candidate.id, status: "conflict", op: keyed && keyed.external_hash === null ? null : { ...base, write_values: false, external_hash: null } };
}

function mapVariant(variant: PortfolioVariant, role: string, profiles: ProfileRow[], taken: Set<string>) {
  const free = profiles.filter((profile) => !taken.has(profile.id));
  const byKey = free.find((profile) => profile.external_key === variant);
  if (byKey) return byKey;
  const byRole = free.find((profile) => !profile.external_key && same(profile.target_role, role));
  if (byRole) return byRole;
  const pattern = variant === "fullstack" ? /\b(full ?stack|developer|desarrollador|entwickler)\b/ : /\b(systems?|sistemas|support|soporte|infra\w*|systemtechnik)\b/;
  return free.find((profile) => !profile.external_key && pattern.test(normalizeText(`${profile.name} ${profile.target_role ?? ""}`))) ?? null;
}

export function buildSyncPlan(portfolio: CareerProfile, state: CurrentState, origin: string, sourceUrl: string, newId: () => string): SyncPlan {
  const base = portfolio.locales[BASE_LOCALE];
  const plan: SyncPlan = { work: [], education: [], certifications: [], languages: [], skills: [], profiles: [], selections: [], translations: [], photo_url: `${origin}${portfolio.photoPath}`, link: { source_url: sourceUrl, content_hash: portfolio.contentHash, report: { added: 0, updated: 0, unchanged: 0, translations: 0, skillsAdded: 0, conflicts: [], removed: [], unmappedVariants: [], dismissed: 0 } } };
  const report = plan.link.report;
  const count = (kind: string, label: string, result: Reconciled) => {
    if (result.status === "conflict") report.conflicts.push({ kind, label }); else report[result.status]++;
  };
  const translate = (record_table: TranslationTable, record_id: string, build: (data: CareerLocaleData) => Record<string, unknown>, locales = TRANSLATED) => {
    for (const locale of locales) plan.translations.push({ record_table, record_id, locale, fields: build(portfolio.locales[locale]) });
  };
  const ids: Record<Kind, string[]> = { work: [], education: [], certifications: [], languages: [] };
  const live = {
    work: state.work.filter((r) => !r.deleted_at), education: state.education.filter((r) => !r.deleted_at),
    certifications: state.certifications.filter((r) => !r.deleted_at), languages: state.languages.filter((r) => !r.deleted_at),
  };
  const dismissedKeys = (rows: Keyed[], liveRows: Keyed[]) => new Set(rows.filter((r) => r.deleted_at && r.external_key && !liveRows.some((l) => l.external_key === r.external_key)).map((r) => r.external_key!));
  const dismissed = {
    work: dismissedKeys(state.work, live.work), education: dismissedKeys(state.education, live.education),
    certifications: dismissedKeys(state.certifications, live.certifications), languages: dismissedKeys(state.languages, live.languages),
  };
  const isDismissed = (kind: Kind, key: string) => { if (!dismissed[kind].has(key)) return false; report.dismissed++; return true; };

  const claimedWork = new Set<string>();
  base.experience.forEach((item, index) => {
    if (isDismissed("work", item.id)) return;
    const result = reconcile(item.id, workValues(item), live.work, claimedWork, workShape,
      (row) => companyToken(row.company) === companyToken(item.company) && firstYear(row.period_label, row.start_date) === firstYear(item.period), newId);
    if (result.op) plan.work.push(result.op);
    count("Experiencia", `${item.title} · ${item.company}`, result);
    ids.work.push(result.id);
    translate("master_work_experiences", result.id, (data) => {
      const e = data.experience[index];
      return { title: e.title, company: e.company, location: e.location, period: e.period, achievements: e.highlights };
    });
  });

  const claimedEducation = new Set<string>();
  base.education.forEach((item, index) => {
    if (isDismissed("education", item.id)) return;
    const result = reconcile(item.id, educationValues(item), live.education, claimedEducation, educationShape,
      (row) => (acronym(row.degree) !== null && acronym(row.degree) === acronym(item.title)) || same(row.degree, item.title), newId);
    if (result.op) plan.education.push(result.op);
    count("Formación", item.title, result);
    ids.education.push(result.id);
    translate("master_education", result.id, (data) => {
      const e = data.education[index];
      return { degree: e.title, ...splitEducationDetail(e.detail) };
    });
  });

  const claimedCerts = new Set<string>();
  base.certifications.forEach((item, index) => {
    if (isDismissed("certifications", item.id)) return;
    const result = reconcile(item.id, certificationValues(item), live.certifications, claimedCerts, certificationShape, (row) => same(row.name, item.title), newId);
    if (result.op) plan.certifications.push(result.op);
    count("Certificación", item.title, result);
    ids.certifications.push(result.id);
    translate("master_certifications", result.id, (data) => {
      const c = data.certifications[index];
      return { name: c.title, ...splitCertificationDetail(c.detail) };
    });
  });

  const claimedLanguages = new Set<string>();
  base.languages.forEach((item, index) => {
    if (isDismissed("languages", item.id)) return;
    const proficiency = proficiencyOf(item.level);
    if (!proficiency) { report.conflicts.push({ kind: "Idioma", label: `${item.name}: nivel no reconocido (${item.level})` }); return; }
    const result = reconcile(item.id, { language_name: item.name, proficiency }, live.languages, claimedLanguages, languageShape, (row) => same(row.language_name, item.name), newId);
    if (result.op) plan.languages.push(result.op);
    count("Idioma", item.name, result);
    ids.languages.push(result.id);
    translate("master_languages", result.id, (data) => ({ language_name: data.languages[index].name, level: data.languages[index].level }), ["es", ...TRANSLATED]);
  });

  // Skills: knowledge rows "Area: A · B · C" of each variant, added if missing, translated when aligned.
  const skillIds = new Map(state.skills.map((skill) => [skill.normalized_name, skill.id]));
  const variantSkills: Record<PortfolioVariant, string[]> = { fullstack: [], systems: [] };
  const translatedSkills = new Set<string>();
  for (const variant of ["fullstack", "systems"] as const) {
    base.variants[variant].knowledge.forEach((row, areaIndex) => {
      const items = row.detail.split(" · ").map((item) => item.trim()).filter(Boolean);
      items.forEach((item, itemIndex) => {
        const { normalizedName, slug } = normalizeSkillName(item);
        if (!normalizedName || !slug || item.length > 100) return;
        let id = skillIds.get(normalizedName);
        if (!id) {
          id = newId();
          skillIds.set(normalizedName, id);
          plan.skills.push({ id, values: { display_name: item, normalized_name: normalizedName, slug, category: row.area } });
          report.skillsAdded++;
        }
        variantSkills[variant].push(id);
        if (translatedSkills.has(id)) return;
        translatedSkills.add(id);
        for (const locale of TRANSLATED) {
          const area = portfolio.locales[locale].variants[variant].knowledge[areaIndex];
          const parts = area?.detail.split(" · ").map((part) => part.trim()).filter(Boolean) ?? [];
          if (area && parts.length === items.length) plan.translations.push({ record_table: "master_skills", record_id: id, locale, fields: { display_name: parts[itemIndex], category: area.area } });
        }
      });
    });
  }

  // Professional profiles: one per portfolio variant (adopted by key, role or name; never created).
  const taken = new Set<string>();
  for (const variant of ["fullstack", "systems"] as const) {
    const v = base.variants[variant];
    const profile = mapVariant(variant, v.role, state.profiles, taken);
    if (!profile) { report.unmappedVariants.push(variant); continue; }
    taken.add(profile.id);
    const result = reconcile(variant, { target_role: v.role, summary: v.profile }, [profile], new Set(), profileShape, () => true, newId);
    if (result.op) plan.profiles.push({ id: result.op.id, write_values: result.op.write_values, external_key: variant, external_hash: result.op.external_hash, values: result.op.values });
    count("Perfil profesional", profile.name, result);
    translate("professional_profiles", profile.id, (data) => {
      const d = data.variants[variant];
      return { target_role: d.role, specialties: d.specialties, summary: d.profile, competencies: d.competencies, availability: data.availability,
        ...(data.commitment ? { commitment: data.commitment } : {}),
        ...(variant === "systems" ? { residency: data.residency, license: data.license } : {}) };
    }, ["es", ...TRANSLATED]);
    (Object.keys(ids) as Kind[]).forEach((kind) => ids[kind].forEach((master_id, index) => plan.selections.push({ kind, profile_id: profile.id, master_id, display_order: index })));
    variantSkills[variant].forEach((master_id, index) => plan.selections.push({ kind: "skills", profile_id: profile.id, master_id, display_order: index }));
  }

  const present = { work: new Set(base.experience.map((e) => e.id)), education: new Set(base.education.map((e) => e.id)), certifications: new Set(base.certifications.map((e) => e.id)), languages: new Set(base.languages.map((e) => e.id)) };
  live.work.filter((r) => r.external_key && !present.work.has(r.external_key)).forEach((r) => report.removed.push({ kind: "Experiencia", label: `${r.title} · ${r.company}` }));
  live.education.filter((r) => r.external_key && !present.education.has(r.external_key)).forEach((r) => report.removed.push({ kind: "Formación", label: r.degree ?? r.institution ?? "" }));
  live.certifications.filter((r) => r.external_key && !present.certifications.has(r.external_key)).forEach((r) => report.removed.push({ kind: "Certificación", label: r.name }));
  live.languages.filter((r) => r.external_key && !present.languages.has(r.external_key)).forEach((r) => report.removed.push({ kind: "Idioma", label: r.language_name }));
  report.translations = plan.translations.length;
  return plan;
}

/**
 * Portfolio skills the portfolio no longer lists for a profile it maps (renamed or removed there, e.g.
 * "Entra ID e Intune (laboratorio propio)" → "Azure AD / Entra ID e Intune"). They are switched off in that
 * profile so CV and portfolio never disagree. Only skills the sync created are touched; skills the user
 * added by hand stay as they are.
 */
export function retiredPortfolioSkills(plan: SyncPlan, portfolioSkillIds: string[]): { profile_id: string; master_id: string }[] {
  const keep = new Map<string, Set<string>>();
  for (const selection of plan.selections) {
    if (selection.kind !== "skills") continue;
    if (!keep.has(selection.profile_id)) keep.set(selection.profile_id, new Set());
    keep.get(selection.profile_id)!.add(selection.master_id);
  }
  return [...keep.entries()].flatMap(([profile_id, kept]) =>
    portfolioSkillIds.filter((id) => !kept.has(id)).map((master_id) => ({ profile_id, master_id })));
}
