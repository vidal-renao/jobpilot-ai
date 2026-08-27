"use server";

import { revalidatePath } from "next/cache";

import { getPersonalInfo, upsertPersonalInfo } from "@/lib/domain/career-profile/personal-info";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import { personalInfoSchema, type PersonalInfoInput } from "@/lib/validations/career-profile";
import type { PersonalInfo } from "@/lib/domain/career-profile/personal-info";

export async function loadPersonalInfo(): Promise<ActionResult<PersonalInfo | null>> {
  try {
    return actionOk(await getPersonalInfo());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load personal information.");
  }
}

export async function savePersonalInfo(
  input: PersonalInfoInput,
): Promise<ActionResult<PersonalInfo>> {
  const parsed = personalInfoSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await upsertPersonalInfo(parsed.data);
    revalidatePath("/profile");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not save personal information.");
  }
}
