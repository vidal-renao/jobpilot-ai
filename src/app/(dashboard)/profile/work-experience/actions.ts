"use server";

import { revalidatePath } from "next/cache";

import {
  createWorkExperience,
  listWorkExperiences,
  softDeleteWorkExperience,
  updateWorkExperience,
  type WorkExperience,
} from "@/lib/domain/career-profile/work-experience";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import {
  workExperienceSchema,
  type WorkExperienceInput,
} from "@/lib/validations/career-profile";

export async function loadWorkExperiences(): Promise<ActionResult<WorkExperience[]>> {
  try {
    return actionOk(await listWorkExperiences());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load work experience.");
  }
}

export async function addWorkExperience(
  input: WorkExperienceInput,
): Promise<ActionResult<WorkExperience>> {
  const parsed = workExperienceSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createWorkExperience(parsed.data);
    revalidatePath("/profile/work-experience");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not add work experience.");
  }
}

export async function editWorkExperience(
  id: string,
  input: WorkExperienceInput,
): Promise<ActionResult<WorkExperience>> {
  const parsed = workExperienceSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateWorkExperience(id, parsed.data);
    revalidatePath("/profile/work-experience");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update work experience.");
  }
}

export async function removeWorkExperience(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteWorkExperience(id);
    revalidatePath("/profile/work-experience");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove work experience.");
  }
}
