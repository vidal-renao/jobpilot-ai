"use server";

import { revalidatePath } from "next/cache";

import {
  createSkill,
  listSkills,
  softDeleteSkill,
  updateSkill,
  type Skill,
} from "@/lib/domain/career-profile/skills";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import { skillSchema, type SkillInput } from "@/lib/validations/career-profile";

export async function loadSkills(): Promise<ActionResult<Skill[]>> {
  try {
    return actionOk(await listSkills());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load skills.");
  }
}

export async function addSkill(input: SkillInput): Promise<ActionResult<Skill>> {
  const parsed = skillSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createSkill(parsed.data);
    revalidatePath("/profile/skills");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not add skill.");
  }
}

export async function editSkill(
  id: string,
  input: SkillInput,
): Promise<ActionResult<Skill>> {
  const parsed = skillSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateSkill(id, parsed.data);
    revalidatePath("/profile/skills");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update skill.");
  }
}

export async function removeSkill(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteSkill(id);
    revalidatePath("/profile/skills");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove skill.");
  }
}
