import "server-only";

import { withTransientSupabaseRetry } from "@/lib/supabase/query-retry";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { SkillInput } from "@/lib/validations/career-profile";

export interface Skill {
  id: string;
  displayName: string;
  normalizedName: string;
  slug: string;
  category: string | null;
  proficiency: string | null;
  yearsExperience: number | null;
}

const SELECT_COLUMNS =
  "id, display_name, normalized_name, slug, category, proficiency, years_experience";

/**
 * Free-text skill normalization per ADR-001 (docs/DATABASE.md §4) — no
 * global taxonomy in MVP. `normalizedName` powers dedup/matching;
 * `slug` is a stable, URL-safe key.
 */
export function normalizeSkillName(raw: string): {
  normalizedName: string;
  slug: string;
} {
  const normalizedName = raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#.-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const slug = normalizedName.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return { normalizedName, slug };
}

function mapRow(row: {
  id: string;
  display_name: string;
  normalized_name: string;
  slug: string;
  category: string | null;
  proficiency: string | null;
  years_experience: number | string | null;
}): Skill {
  return {
    id: row.id,
    displayName: row.display_name,
    normalizedName: row.normalized_name,
    slug: row.slug,
    category: row.category,
    proficiency: row.proficiency,
    yearsExperience:
      row.years_experience === null ? null : Number(row.years_experience),
  };
}

export async function listSkills(): Promise<Skill[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await withTransientSupabaseRetry(() =>
    supabase
      .from("master_skills")
      .select(SELECT_COLUMNS)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("display_name", { ascending: true }),
  );

  if (error) throw new DomainError(`Could not load skills: ${error.message}`);
  return (data ?? []).map(mapRow);
}

export async function createSkill(input: SkillInput): Promise<Skill> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { normalizedName, slug } = normalizeSkillName(input.displayName);

  const { data, error } = await supabase
    .from("master_skills")
    .insert({
      user_id: userId,
      display_name: input.displayName,
      normalized_name: normalizedName,
      slug,
      category: input.category ?? null,
      proficiency: input.proficiency ?? null,
      years_experience: input.yearsExperience ?? null,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new DomainError(
        `You already have "${input.displayName}" in your skills.`,
        "validation_failed",
      );
    }
    throw new DomainError(`Could not add skill: ${error.message}`);
  }
  return mapRow(data);
}

export async function updateSkill(id: string, input: SkillInput): Promise<Skill> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { normalizedName, slug } = normalizeSkillName(input.displayName);

  const { data, error } = await supabase
    .from("master_skills")
    .update({
      display_name: input.displayName,
      normalized_name: normalizedName,
      slug,
      category: input.category ?? null,
      proficiency: input.proficiency ?? null,
      years_experience: input.yearsExperience ?? null,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update skill: ${error.message}`);
  if (!data) throw new DomainError("Skill not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteSkill(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("master_skills")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove skill: ${error.message}`);
}
