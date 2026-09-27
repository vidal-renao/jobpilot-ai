"use server";
import { selectActiveProfile } from "@/app/(dashboard)/profile-selection";

import { revalidatePath } from "next/cache";

import { listCertifications } from "@/lib/domain/career-profile/certifications";
import { listEducation } from "@/lib/domain/career-profile/education";
import { listLanguages } from "@/lib/domain/career-profile/languages";
import { listSkills } from "@/lib/domain/career-profile/skills";
import { listWorkExperiences } from "@/lib/domain/career-profile/work-experience";
import {
  createProfessionalProfile,
  getProfessionalProfile,
  listProfessionalProfiles,
  listSelections,
  setSelection,
  softDeleteProfessionalProfile,
  updateProfessionalProfile,
  type ProfessionalProfile,
  type SelectableEntity,
} from "@/lib/domain/professional-profile";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import {
  professionalProfileSchema,
  type ProfessionalProfileInput,
} from "@/lib/validations/career-profile";

export async function loadProfessionalProfiles(): Promise<
  ActionResult<ProfessionalProfile[]>
> {
  try {
    return actionOk(await listProfessionalProfiles());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load professional profiles.");
  }
}

export async function addProfessionalProfile(
  input: ProfessionalProfileInput,
): Promise<ActionResult<ProfessionalProfile>> {
  const parsed = professionalProfileSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createProfessionalProfile(parsed.data);
    if (parsed.data.isDefault) await selectActiveProfile(result.id);
    revalidatePath("/", "layout");
    revalidatePath("/profile/professional-profiles");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not create professional profile.");
  }
}

export async function editProfessionalProfile(
  id: string,
  input: ProfessionalProfileInput,
): Promise<ActionResult<ProfessionalProfile>> {
  const parsed = professionalProfileSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateProfessionalProfile(id, parsed.data);
    revalidatePath("/", "layout");
    revalidatePath("/profile/professional-profiles");
    revalidatePath(`/profile/professional-profiles/${id}`);
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update professional profile.");
  }
}

export async function removeProfessionalProfile(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteProfessionalProfile(id);
    revalidatePath("/", "layout");
    revalidatePath("/profile/professional-profiles");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove professional profile.");
  }
}

export interface ProfileEditorData {
  profile: ProfessionalProfile;
  workExperiences: Awaited<ReturnType<typeof listWorkExperiences>>;
  skills: Awaited<ReturnType<typeof listSkills>>;
  education: Awaited<ReturnType<typeof listEducation>>;
  certifications: Awaited<ReturnType<typeof listCertifications>>;
  languages: Awaited<ReturnType<typeof listLanguages>>;
  selections: Record<SelectableEntity, Set<string>>;
}

/** Everything the Professional Profile editor needs: profile metadata, every
 * master record the user owns (so any of them can be selected), and which
 * ones are currently included in this profile. */
export async function loadProfileEditorData(
  profileId: string,
): Promise<ActionResult<ProfileEditorData>> {
  try {
    const profile = await getProfessionalProfile(profileId);
    if (!profile) return actionError("Professional profile not found.");

    const [workExperiences, skills, education, certifications, languages] =
      await Promise.all([
        listWorkExperiences(),
        listSkills(),
        listEducation(),
        listCertifications(),
        listLanguages(),
      ]);

    const entities: SelectableEntity[] = [
      "work_experiences",
      "skills",
      "education",
      "certifications",
      "languages",
    ];
    const selectionLists = await Promise.all(
      entities.map((entity) => listSelections(profileId, entity)),
    );
    const selections = Object.fromEntries(
      entities.map((entity, i) => [
        entity,
        new Set(selectionLists[i].filter((s) => s.included).map((s) => s.masterId)),
      ]),
    ) as Record<SelectableEntity, Set<string>>;

    return actionOk({
      profile,
      workExperiences,
      skills,
      education,
      certifications,
      languages,
      selections,
    });
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load professional profile.");
  }
}

export async function toggleProfileSelection(
  profileId: string,
  entity: SelectableEntity,
  masterId: string,
  include: boolean,
): Promise<ActionResult<null>> {
  try {
    await setSelection(profileId, entity, masterId, include);
    revalidatePath("/", "layout");
    revalidatePath(`/profile/professional-profiles/${profileId}`);
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update selection.");
  }
}
