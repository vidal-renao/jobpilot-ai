"use server";

import { revalidatePath } from "next/cache";

import {
  createEducation,
  listEducation,
  softDeleteEducation,
  updateEducation,
  type Education,
} from "@/lib/domain/career-profile/education";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import { educationSchema, type EducationInput } from "@/lib/validations/career-profile";

export async function loadEducation(): Promise<ActionResult<Education[]>> {
  try {
    return actionOk(await listEducation());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load education.");
  }
}

export async function addEducation(input: EducationInput): Promise<ActionResult<Education>> {
  const parsed = educationSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createEducation(parsed.data);
    revalidatePath("/profile/education");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not add education.");
  }
}

export async function editEducation(
  id: string,
  input: EducationInput,
): Promise<ActionResult<Education>> {
  const parsed = educationSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateEducation(id, parsed.data);
    revalidatePath("/profile/education");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update education.");
  }
}

export async function removeEducation(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteEducation(id);
    revalidatePath("/profile/education");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove education.");
  }
}
