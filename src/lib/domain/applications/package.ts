import "server-only";
import { isSentApplication } from "./state";
import { STALE_DOCUMENTS, postingIssues } from "@/lib/domain/jobs/quality";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { getPersonalInfo } from "@/lib/domain/career-profile/personal-info";
import { listWorkExperiences } from "@/lib/domain/career-profile/work-experience";
import { listEducation } from "@/lib/domain/career-profile/education";
import { listCertifications } from "@/lib/domain/career-profile/certifications";
import { listSkills } from "@/lib/domain/career-profile/skills";
import { listLanguages } from "@/lib/domain/career-profile/languages";
import { getProfessionalProfile, listSelections } from "@/lib/domain/professional-profile";
import { MIN_VERIFIABLE_SKILLS, canonicalSkill, expandEvidence, isBetterMatch, profileForTitle, profileMatch, type ProfileMatch } from "@/lib/domain/matching/profile-match";
import { getWorkCommitment } from "@/lib/domain/career-profile/commitment";
import { applicationCvSchema, buildApplicationCv, type ApplicationCv } from "./cv-builder";
import { buildLetter, contactFromPosting, contactSchema, letterSchema, salutationFor, type Contact, type Letter } from "./letter";
import { focusCv, jobFocus, presentForPermanent, forEngagement } from "./relevance";
import { NEEDS_POSTING } from "./needs-posting";
import { availabilityFor, contractTerms, languageRequirements, languageWarnings, unscoredGaps } from "./posting-requirements";
import { detectJobLanguage, documentLocaleFor, type DocumentLocale, type DetectedLocale } from "./language";

const localeSchema = z.enum(["de", "en", "es"]);
const ordered = (rows: { masterId: string; included: boolean; displayOrder: number }[]) =>
  rows.filter((row) => row.included).sort((a, b) => a.displayOrder - b.displayOrder).map((row) => row.masterId);

export interface PackageJob { id: string; owned: boolean; position: string; company: string | null; location: string | null; companyAddress: string | null; key_skills: string[]; summary: string | null; url: string | null; workload?: string | null }

async function loadJob(jobId: string): Promise<PackageJob> {
  const client = await createClient();
  const { data, error } = await client.from("jobs").select("id,position,location,company_address,workload,key_skills,description_summary,verified_url,direct_job_url,company_id,owner_user_id").eq("id", jobId).maybeSingle();
  if (error) throw new DomainError("No se pudo leer la oferta.");
  if (!data) throw new DomainError("Oferta no disponible.", "not_found");
  const company = data.company_id ? (await client.from("companies").select("name").eq("id", data.company_id).maybeSingle()).data?.name ?? null : null;
  const userId = await requireUserId();
  return { id: data.id, owned: data.owner_user_id === userId, position: data.position, company, location: data.location, companyAddress: data.company_address ?? null, key_skills: data.key_skills ?? [], summary: data.description_summary, url: data.verified_url ?? data.direct_job_url, workload: (data.workload as string | null) ?? null };
}

/** Best owned profile for the job: the highest explainable match, else the active/default one. */
async function chooseProfile(userId: string, job: PackageJob, requested?: string) {
  const client = await createClient();
  const { data: profiles, error } = await client.from("professional_profiles").select("id,name,target_role,is_default").eq("user_id", userId).is("deleted_at", null).order("is_default", { ascending: false }).order("created_at");
  if (error || !profiles?.length) throw new DomainError("Crea un perfil profesional antes de preparar candidaturas.", "validation_failed");
  if (requested) {
    const chosen = profiles.find((profile) => profile.id === requested);
    if (!chosen) throw new DomainError("Perfil no disponible.", "not_found");
    return chosen;
  }
  // Same rule as the radar: verified beats «Por verificar», then the higher score.
  let best: { profile: (typeof profiles)[number]; match: ProfileMatch } | null = null;
  for (const profile of profiles) {
    const links = await client.from("pp_skills").select("master_skill_id").eq("professional_profile_id", profile.id).eq("include", true);
    const ids = (links.data ?? []).map((link) => link.master_skill_id);
    const skills = ids.length ? (await client.from("master_skills").select("id,display_name").eq("user_id", userId).is("deleted_at", null).in("id", ids)).data ?? [] : [];
    const match = profileMatch({ position: job.position, key_skills: job.key_skills, location: job.location }, profile, skills);
    if (match && isBetterMatch(match, best?.match ?? null)) best = { profile, match };
  }
  return best?.profile ?? profileForTitle(job.position, profiles) ?? profiles[0];
}

async function buildDocuments(userId: string, job: PackageJob, profileId: string, locale: DocumentLocale, contact: Contact | null) {
  const client = await createClient();
  const profile = await getProfessionalProfile(profileId);
  if (!profile) throw new DomainError("Perfil no disponible.", "not_found");
  const [commitment, person, photo, work, education, certifications, skills, languages, sw, se, sc, ss, sl, translations, profileEs] = await Promise.all([
    getWorkCommitment(),
    getPersonalInfo(),
    client.from("master_personal_info").select("photo_url").eq("user_id", userId).maybeSingle(),
    listWorkExperiences(), listEducation(), listCertifications(), listSkills(), listLanguages(),
    listSelections(profileId, "work_experiences"), listSelections(profileId, "education"), listSelections(profileId, "certifications"), listSelections(profileId, "skills"), listSelections(profileId, "languages"),
    client.from("master_translations").select("record_id,fields").eq("user_id", userId).eq("locale", locale),
    client.from("master_translations").select("fields").eq("user_id", userId).eq("record_table", "professional_profiles").eq("record_id", profileId).eq("locale", "es").maybeSingle(),
  ]);
  if (!person?.fullName) throw new DomainError("Añade tu nombre en Datos personales antes de preparar candidaturas.", "validation_failed");
  if (translations.error) throw new DomainError("No se pudieron leer las traducciones.");
  const { cv: fullCv, gaps } = buildApplicationCv({
    locale,
    person: { ...person, fullName: person.fullName, photoUrl: photo.data?.photo_url ?? null },
    profile: { id: profile.id, targetRole: profile.targetRole, summary: profile.summary },
    work, education, certifications, skills, languages,
    selected: { work: ordered(sw), education: ordered(se), certifications: ordered(sc), skills: ordered(ss), languages: ordered(sl) },
    translations: new Map((translations.data ?? []).map((row) => [row.record_id as string, row.fields as Record<string, unknown>])),
    profileBase: (profileEs.data?.fields as Record<string, unknown> | undefined) ?? null,
  });
  const profileSkills = skills.filter((skill) => ordered(ss).includes(skill.id)).map((skill) => ({ id: skill.id, display_name: skill.displayName }));
  // Skills the ad asks for that the profile literally has (ad spelling: "Node.js"), and the ones it lacks.
  const own = new Set(expandEvidence(profileSkills).map((skill) => canonicalSkill(skill.display_name)));
  const matched = job.key_skills.filter((skill) => own.has(canonicalSkill(skill)));
  const missing = job.key_skills.filter((skill) => !own.has(canonicalSkill(skill)));
  if (missing.length) gaps.push(`El anuncio pide y tu perfil no incluye: ${missing.join(" · ")}`);
  if (!job.key_skills.length) gaps.push("El anuncio no lista habilidades: la carta no menciona habilidades concretas");
  const adText = `${job.position} ${job.summary ?? ""}`;
  // Tools the ad names outside the scored catalogue: a warning only, never a claim in the CV or letter.
  const fullText = JSON.stringify(fullCv);
  const unscored = unscoredGaps(adText, fullText);
  if (unscored.length) gaps.push(`El anuncio también menciona y tu perfil no incluye (solo aviso): ${unscored.join(" · ")}`);
  // Required languages the portfolio does not reach.
  gaps.push(...languageWarnings(languageRequirements(adText), fullCv.languages));
  // The CV keeps only what supports this job; what was left out is listed for the user to check.
  const focus = jobFocus(job.position, job.key_skills, fullCv.person.title, job.summary ?? "");
  const focused = focusCv(fullCv, focus);
  const omitted = focused.omitted;
  // Seeking a permanent position (stated by the user): current self-employment shown as own IT projects.
  const presented = commitment?.seeksPermanent ? presentForPermanent(focused.cv, focus) : focused.cv;
  // Project / fixed-term or part-time ad: the CV does not state "permanent position 80–100 %"; the user decides how to answer.
  const engaged = forEngagement(presented, adText);
  const contract = contractTerms(adText, job.workload ?? null);
  const availability = availabilityFor(engaged.person.availability, contract);
  const cv = availability === engaged.person.availability ? engaged : { ...engaged, person: { ...engaged.person, availability } };
  if (contract.temporary || contract.partTime) {
    const kind = [contract.temporary ? `temporal («${contract.temporary}»)` : null, contract.partTime ? `a tiempo parcial («${contract.partTime}»)` : null].filter(Boolean).join(" y ");
    gaps.push(`Contrato: la oferta es ${kind}. Se ha quitado «busco puesto fijo / 80–100 %» del CV y de la carta. Si quieres decir «abierto a extensión» o «abierto a ampliar el porcentaje», añádelo al portfolio y regenera.`);
  }
  if (omitted.length) gaps.push(`Omitido por no ser relevante para esta oferta: ${omitted.slice(0, 10).join(" · ")}${omitted.length > 10 ? " …" : ""}`);
  const letter = buildLetter(cv, { id: job.id, position: job.position, company: job.company, location: job.location, companyAddress: job.companyAddress, summary: job.summary, skills: job.key_skills, contract }, matched, locale, contact, commitment);
  return { cv, letter, gaps };
}

async function saveCv(userId: string, profileId: string, cv: ApplicationCv, title: string) {
  const client = await createClient();
  const { data, error } = await client.from("cvs").insert({ user_id: userId, professional_profile_id: profileId, title: title.slice(0, 200), template_id: "application-v2", snapshot: cv }).select("id").single();
  if (error || !data) throw new DomainError("No se pudo guardar el CV.");
  return data.id as string;
}

/** Create (or rebuild) the job's package. A rebuild keeps a manually edited letter unless asked otherwise. */
export async function preparePackage(jobId: string, options: { locale?: string; profileId?: string; resetLetter?: boolean; contact?: Contact | null } = {}) {
  z.uuid().parse(jobId);
  if (options.profileId) z.uuid().parse(options.profileId);
  const userId = await requireUserId();
  const client = await createClient();
  const job = await loadJob(jobId);
  const issues = postingIssues(job);
  if (issues.length) throw new DomainError(issues.join(" "), "validation_failed");
  // An own job known only from an alert (no posting text, too few skills): ask for the ad first.
  if (job.owned && !job.summary?.trim() && job.key_skills.length < MIN_VERIFIABLE_SKILLS) throw new DomainError(NEEDS_POSTING, "validation_failed");
  const { data: existing } = await client.from("application_packages").select("id,cv_id,locale,professional_profile_id,letter,letter_edited,status,contact").eq("user_id", userId).eq("job_id", jobId).maybeSingle();
  const detected: DetectedLocale = detectJobLanguage({ position: job.position, summary: job.summary, location: job.location }).locale;
  const locale = options.locale ? localeSchema.parse(options.locale) : (existing?.locale as DocumentLocale | undefined) ?? documentLocaleFor(detected);
  const profile = await chooseProfile(userId, job, options.profileId ?? existing?.professional_profile_id);
  const savedContact = contactSchema.safeParse(existing?.contact);
  // Precedence: contact already saved on the package > contact confirmed when adding the link > detected in the ad.
  const contact = savedContact.success ? savedContact.data : options.contact ?? contactFromPosting(job.summary);
  const { cv, letter, gaps } = await buildDocuments(userId, job, profile.id, locale, contact);
  const cvId = await saveCv(userId, profile.id, cv, `${job.position} · ${job.company ?? ""}`);
  const keepLetter = existing?.letter_edited && !options.resetLetter && existing.locale === locale;
  const values = {
    user_id: userId, job_id: jobId, professional_profile_id: profile.id, cv_id: cvId, locale, detected_locale: detected,
    letter: keepLetter ? existing!.letter : letter, letter_edited: Boolean(keepLetter), gaps, contact,
  };
  const result = existing
    ? await client.from("application_packages").update(values).eq("id", existing.id).eq("user_id", userId).select("id").single()
    : await client.from("application_packages").insert(values).select("id").single();
  if (result.error || !result.data) throw new DomainError("No se pudo guardar la candidatura.");
  if (existing) await client.from("cvs").update({ deleted_at: new Date().toISOString() }).eq("id", existing.cv_id).eq("user_id", userId);
  // Mark the pipeline as "preparing" without overriding a later status (applied, interview…).
  const { data: application } = await client.from("applications").select("status").eq("user_id", userId).eq("job_id", jobId).maybeSingle();
  if (!application || application.status === "not_applied") {
    await client.from("applications").upsert({ user_id: userId, job_id: jobId, status: "preparing", updated_at: new Date().toISOString() }, { onConflict: "user_id,job_id" });
  }
  return result.data.id as string;
}

export interface ApplicationPackage {
  id: string; jobId: string; profileId: string; profileName: string; locale: DocumentLocale; detectedLocale: DetectedLocale | null;
  status: "draft" | "sent" | "discarded"; letter: Letter; contact: Contact | null; letterEdited: boolean; gaps: string[]; cv: ApplicationCv; job: PackageJob; updatedAt: string;
  /** Tracker state of the same job: an application can be sent outside the package (portal, mail, manual). */
  application: { status: string; date: string | null } | null;
}

export { SENT_APPLICATION_STATUSES, isSentApplication } from "./state";

export async function getPackage(id: string): Promise<ApplicationPackage | null> {
  z.uuid().parse(id);
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("application_packages").select("id,job_id,professional_profile_id,cv_id,locale,detected_locale,status,letter,letter_edited,gaps,updated_at,contact").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new DomainError("No se pudo leer la candidatura.");
  if (!data) return null;
  const [cv, profile, job, application] = await Promise.all([
    client.from("cvs").select("snapshot").eq("id", data.cv_id).eq("user_id", userId).single(),
    client.from("professional_profiles").select("name").eq("id", data.professional_profile_id).single(),
    loadJob(data.job_id),
    client.from("applications").select("status,application_date").eq("user_id", userId).eq("job_id", data.job_id).maybeSingle(),
  ]);
  if (cv.error || !cv.data) throw new DomainError("CV de la candidatura no disponible.");
  return {
    id: data.id, jobId: data.job_id, profileId: data.professional_profile_id, profileName: profile.data?.name ?? "", locale: data.locale, detectedLocale: data.detected_locale,
    status: data.status, letter: letterSchema.parse(data.letter), contact: contactSchema.safeParse(data.contact).success ? contactSchema.parse(data.contact) : null, letterEdited: data.letter_edited, gaps: z.array(z.string()).parse(data.gaps),
    cv: applicationCvSchema.parse(cv.data.snapshot), job, updatedAt: data.updated_at,
    application: application.data ? { status: application.data.status as string, date: (application.data.application_date as string | null) ?? null } : null,
  };
}

export async function getPackageIdForJob(jobId: string) {
  z.uuid().parse(jobId);
  const userId = await requireUserId();
  const client = await createClient();
  const { data } = await client.from("application_packages").select("id").eq("user_id", userId).eq("job_id", jobId).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export async function saveLetter(id: string, input: unknown) {
  z.uuid().parse(id);
  const letter = letterSchema.parse(input);
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("application_packages").update({ letter, letter_edited: true }).eq("id", id).eq("user_id", userId).eq("status", "draft").select("id").maybeSingle();
  if (error || !data) throw new DomainError("No se pudo guardar la carta (¿ya está enviada o descartada?).");
}

/**
 * The only way a package becomes "sent": an explicit confirmation by the user after applying on
 * the employer's site. Nothing is ever sent automatically.
 */
export async function decidePackage(id: string, decision: "sent" | "discarded" | "draft") {
  z.uuid().parse(id);
  const userId = await requireUserId();
  const client = await createClient();
  const { data: pkg } = await client.from("application_packages").select("job_id,gaps").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!pkg) throw new DomainError("No se pudo actualizar la candidatura.");
  const { data: current } = await client.from("applications").select("status").eq("user_id", userId).eq("job_id", pkg.job_id).maybeSingle();
  if (decision === "sent") {
    const issues = postingIssues(await loadJob(pkg.job_id));
    if (issues.length || (Array.isArray(pkg.gaps) && pkg.gaps.includes(STALE_DOCUMENTS))) throw new DomainError(issues.join(" ") || STALE_DOCUMENTS, "validation_failed");
  }
  const alreadySent = isSentApplication(current?.status as string | undefined);
  // An application already sent (recorded by hand, from the mailbox or a portal) is never discarded.
  if (decision === "discarded" && alreadySent) throw new DomainError("Esta oferta ya está aplicada: no se puede descartar.", "validation_failed");
  // Back to draft = "I have not sent it": undo the "Aplicado" record, unless there is proof it was really sent.
  if (decision === "draft" && alreadySent) {
    if (current?.status !== "applied") throw new DomainError("Esta candidatura ya tiene respuesta del empleador (entrevista, rechazo u oferta): no se puede volver a borrador.", "validation_failed");
    const [{ data: sentMail }, { data: sentByApp }] = await Promise.all([
      client.from("application_mail_events").select("occurred_at").eq("user_id", userId).eq("job_id", pkg.job_id).eq("kind", "sent").limit(1),
      client.from("notes").select("created_at").eq("user_id", userId).eq("job_id", pkg.job_id).like("body", "Enviada por correo desde JobPilot%").limit(1),
    ]);
    if (sentMail?.length || sentByApp?.length) {
      throw new DomainError("Consta un correo de candidatura enviado para esta oferta: no se puede volver a borrador.", "validation_failed");
    }
    const { error: undoError } = await client.from("applications")
      .update({ status: "preparing", application_date: null, follow_up_date: null, updated_at: new Date().toISOString() })
      .eq("user_id", userId).eq("job_id", pkg.job_id).eq("status", "applied");
    if (undoError) throw new DomainError("No se pudo quitar el estado «Aplicado».");
  }
  const { data, error } = await client.from("application_packages")
    .update({ status: decision, decided_at: decision === "draft" ? null : new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).select("job_id").maybeSingle();
  if (error || !data) throw new DomainError("No se pudo actualizar la candidatura.");
  // Already sent: keep its real status and date (never overwrite "interview" with "applied").
  if (decision === "sent" && !alreadySent) {
    const today = new Date();
    const followUp = new Date(today.getTime() + 7 * 86_400_000);
    const iso = (date: Date) => date.toISOString().slice(0, 10);
    const { error: appError } = await client.from("applications").upsert(
      { user_id: userId, job_id: data.job_id, status: "applied", application_date: iso(today), follow_up_date: iso(followUp), updated_at: today.toISOString() },
      { onConflict: "user_id,job_id" });
    if (appError) throw new DomainError("La candidatura se marcó como enviada, pero no se pudo actualizar el seguimiento.");
  }
  return data.job_id as string;
}

/** Set (or clear) the contact person; only the salutation of the letter changes. */
export async function setPackageContact(id: string, input: unknown) {
  z.uuid().parse(id);
  const typed = input === null ? null : contactSchema.pick({ gender: true, name: true }).parse(input);
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("application_packages").select("letter,locale,contact").eq("id", id).eq("user_id", userId).eq("status", "draft").maybeSingle();
  if (error || !data) throw new DomainError("Candidatura no disponible o ya decidida.");
  // Role/phone from the ad stay while the name is unchanged; the position contact is independent of the salutation.
  const saved = contactSchema.safeParse(data.contact);
  const previous = saved.success ? saved.data : null;
  const contact = typed === null ? null : contactSchema.parse({
    ...(previous && previous.name === typed.name ? { role: previous.role, phone: previous.phone } : {}),
    ...(previous?.jobContact ? { jobContact: previous.jobContact } : {}),
    ...typed, source: "user",
  });
  const letter = { ...letterSchema.parse(data.letter), salutation: salutationFor(data.locale as DocumentLocale, contact) };
  const result = await client.from("application_packages").update({ contact, letter }).eq("id", id).eq("user_id", userId).select("id").maybeSingle();
  if (result.error || !result.data) throw new DomainError("No se pudo guardar la persona de contacto.");
}
