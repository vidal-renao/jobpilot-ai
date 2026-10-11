import "server-only";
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
import { cvSnapshotSchema, selectedRows, type CvSnapshot } from "./snapshot";

export async function buildSnapshot(profileId: string): Promise<CvSnapshot> {
  z.uuid().parse(profileId);
  const profile = await getProfessionalProfile(profileId);
  if (!profile) throw new DomainError("Perfil no disponible.", "not_found");
  const [person, work, education, certs, skills, languages, sw, se, sc, ss, sl] = await Promise.all([
    getPersonalInfo(), listWorkExperiences(), listEducation(), listCertifications(), listSkills(), listLanguages(),
    listSelections(profileId,"work_experiences"),listSelections(profileId,"education"),listSelections(profileId,"certifications"),listSelections(profileId,"skills"),listSelections(profileId,"languages"),
  ]);
  if (!person?.fullName) throw new DomainError("Añade tu nombre en Datos personales antes de crear el CV.", "validation_failed");
  const snapshot: CvSnapshot = {
    version: 1, profileId,
    person: { name: person.fullName, title: profile.targetRole ?? person.headline ?? "", summary: profile.summary ?? person.summary ?? "",
      contact: [person.location, person.phone, person.contactEmail, person.linkedinUrl, person.portfolioUrl, person.githubUrl].filter((v): v is string => Boolean(v)) },
    sections: [
      { title: "Experiencia profesional", items: selectedRows(work,sw).map((w) => ({ sourceId:w.id, label:w.title, detail:[w.company,w.location].filter(Boolean).join(" · "), period:w.periodLabel ?? `${w.startDate ?? "Fecha no indicada"} — ${w.endDate ?? "Actualidad"}`, body:w.description ?? "", bullets:w.achievements })) },
      { title: "Formación", items: selectedRows(education,se).map((e) => ({ sourceId:e.id, label:e.degree ?? e.fieldOfStudy ?? "Formación", detail:e.institution, period:[e.startDate,e.endDate].filter(Boolean).join(" — "), body:e.description ?? "", bullets:[] })) },
      { title: "Certificaciones y cursos", items: selectedRows(certs,sc).map((c) => ({ sourceId:c.id, label:c.name, detail:c.issuingOrganization ?? "", period:c.issueDate ?? c.issueDateLabel ?? "", body:"", bullets:[] })) },
      { title: "Habilidades", items: selectedRows(skills,ss).map((s) => ({ sourceId:s.id, label:s.displayName, detail:s.category ?? "", period:"", body:"", bullets:[] })) },
      { title: "Idiomas", items: selectedRows(languages,sl).map((l) => ({ sourceId:l.id, label:l.languageName, detail:l.proficiency === "native" ? "Lengua materna" : l.proficiency === "passive" ? "Comprensión pasiva" : l.proficiency, period:"", body:"", bullets:[] })) },
    ].filter((section) => section.items.length),
  };
  if (!snapshot.sections.length) throw new DomainError("Selecciona los datos que quieres incluir en este perfil antes de generar el CV.","validation_failed");
  return cvSnapshotSchema.parse(snapshot);
}
export async function createCv(profileId: string) {
  const userId = await requireUserId();
  const snapshot = await buildSnapshot(profileId);
  const client = await createClient();
  const { data,error } = await client.from("cvs").insert({ user_id:userId, professional_profile_id:profileId, title:(snapshot.person.title || "CV").slice(0,200), snapshot }).select("id").single();
  if (error || !data) throw new DomainError("Could not save CV snapshot");
  return data.id as string;
}
export async function listCvs() {
  const userId = await requireUserId(); const client = await createClient();
  const {data,error}=await client.from("cvs").select("id,title,created_at,professional_profile_id").eq("user_id",userId).eq("template_id","standard-v1").is("deleted_at",null).order("created_at",{ascending:false});
  if(error) throw new DomainError("Could not list CVs");
  return (data ?? []) as {id:string;title:string;created_at:string;professional_profile_id:string}[];
}
export async function getCv(id:string) {
  z.uuid().parse(id); const userId=await requireUserId(); const client=await createClient();
  const {data,error}=await client.from("cvs").select("id,title,snapshot,created_at").eq("user_id",userId).eq("id",id).eq("template_id","standard-v1").is("deleted_at",null).maybeSingle();
  if(error) throw new DomainError("Could not load CV");
  return data ? {...data,snapshot:cvSnapshotSchema.parse(data.snapshot)} : null;
}
export async function archiveCv(id:string) {
  z.uuid().parse(id); const userId=await requireUserId(); const client=await createClient();
  const {error}=await client.from("cvs").update({deleted_at:new Date().toISOString()}).eq("id",id).eq("user_id",userId);
  if(error) throw new DomainError("Could not archive CV");
}
