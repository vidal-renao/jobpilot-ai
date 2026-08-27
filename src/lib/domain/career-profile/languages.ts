import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { LanguageInput } from "@/lib/validations/career-profile";

export interface Language {
  id: string;
  languageName: string;
  proficiency: string;
}

const SELECT_COLUMNS = "id, language_name, proficiency";

function mapRow(row: {
  id: string;
  language_name: string;
  proficiency: string;
}): Language {
  return { id: row.id, languageName: row.language_name, proficiency: row.proficiency };
}

export async function listLanguages(): Promise<Language[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_languages")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("language_name", { ascending: true });

  if (error) throw new DomainError(`Could not load languages: ${error.message}`);
  return (data ?? []).map(mapRow);
}

export async function createLanguage(input: LanguageInput): Promise<Language> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_languages")
    .insert({
      user_id: userId,
      language_name: input.languageName,
      proficiency: input.proficiency,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new DomainError(
        `You already have "${input.languageName}" in your languages.`,
        "validation_failed",
      );
    }
    throw new DomainError(`Could not add language: ${error.message}`);
  }
  return mapRow(data);
}

export async function updateLanguage(
  id: string,
  input: LanguageInput,
): Promise<Language> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_languages")
    .update({ language_name: input.languageName, proficiency: input.proficiency })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update language: ${error.message}`);
  if (!data) throw new DomainError("Language not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteLanguage(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("master_languages")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove language: ${error.message}`);
}
