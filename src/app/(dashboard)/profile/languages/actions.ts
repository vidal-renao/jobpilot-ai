"use server";

import { revalidatePath } from "next/cache";

import {
  createLanguage,
  listLanguages,
  softDeleteLanguage,
  updateLanguage,
  type Language,
} from "@/lib/domain/career-profile/languages";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import { DomainError } from "@/lib/domain/shared/errors";
import { languageSchema, type LanguageInput } from "@/lib/validations/career-profile";

export async function loadLanguages(): Promise<ActionResult<Language[]>> {
  try {
    return actionOk(await listLanguages());
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not load languages.");
  }
}

export async function addLanguage(input: LanguageInput): Promise<ActionResult<Language>> {
  const parsed = languageSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await createLanguage(parsed.data);
    revalidatePath("/profile/languages");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not add language.");
  }
}

export async function editLanguage(
  id: string,
  input: LanguageInput,
): Promise<ActionResult<Language>> {
  const parsed = languageSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Please fix the highlighted fields.", parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  try {
    const result = await updateLanguage(id, parsed.data);
    revalidatePath("/profile/languages");
    return actionOk(result);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not update language.");
  }
}

export async function removeLanguage(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteLanguage(id);
    revalidatePath("/profile/languages");
    return actionOk(null);
  } catch (err) {
    return actionError(err instanceof DomainError ? err.message : "Could not remove language.");
  }
}
