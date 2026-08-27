import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { ProfessionalProfileInput } from "@/lib/validations/career-profile";

export interface ProfessionalProfile {
  id: string;
  name: string;
  targetRole: string | null;
  targetIndustry: string | null;
  summary: string | null;
  isDefault: boolean;
}

const SELECT_COLUMNS = "id, name, target_role, target_industry, summary, is_default";

function mapRow(row: {
  id: string;
  name: string;
  target_role: string | null;
  target_industry: string | null;
  summary: string | null;
  is_default: boolean;
}): ProfessionalProfile {
  return {
    id: row.id,
    name: row.name,
    targetRole: row.target_role,
    targetIndustry: row.target_industry,
    summary: row.summary,
    isDefault: row.is_default,
  };
}

export async function listProfessionalProfiles(): Promise<ProfessionalProfile[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("professional_profiles")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error) throw new DomainError(`Could not load professional profiles: ${error.message}`);
  return (data ?? []).map(mapRow);
}

export async function getProfessionalProfile(
  id: string,
): Promise<ProfessionalProfile | null> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("professional_profiles")
    .select(SELECT_COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw new DomainError(`Could not load professional profile: ${error.message}`);
  return data ? mapRow(data) : null;
}

export async function createProfessionalProfile(
  input: ProfessionalProfileInput,
): Promise<ProfessionalProfile> {
  const userId = await requireUserId();
  const supabase = await createClient();

  if (input.isDefault) {
    await supabase
      .from("professional_profiles")
      .update({ is_default: false })
      .eq("user_id", userId);
  }

  const { data, error } = await supabase
    .from("professional_profiles")
    .insert({
      user_id: userId,
      name: input.name,
      target_role: input.targetRole ?? null,
      target_industry: input.targetIndustry ?? null,
      summary: input.summary ?? null,
      is_default: input.isDefault,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not create professional profile: ${error.message}`);
  return mapRow(data);
}

export async function updateProfessionalProfile(
  id: string,
  input: ProfessionalProfileInput,
): Promise<ProfessionalProfile> {
  const userId = await requireUserId();
  const supabase = await createClient();

  if (input.isDefault) {
    await supabase
      .from("professional_profiles")
      .update({ is_default: false })
      .eq("user_id", userId)
      .neq("id", id);
  }

  const { data, error } = await supabase
    .from("professional_profiles")
    .update({
      name: input.name,
      target_role: input.targetRole ?? null,
      target_industry: input.targetIndustry ?? null,
      summary: input.summary ?? null,
      is_default: input.isDefault,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update professional profile: ${error.message}`);
  if (!data) throw new DomainError("Professional profile not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteProfessionalProfile(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("professional_profiles")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove professional profile: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Master-record selection (docs/DATABASE.md §5) — junction tables reference
// master rows by id; they never copy field values. One config entry per
// junction table since the CRUD shape is identical, only names differ.
// ---------------------------------------------------------------------------

export type SelectableEntity =
  | "work_experiences"
  | "education"
  | "certifications"
  | "languages"
  | "skills";

const JUNCTION_CONFIG: Record<
  SelectableEntity,
  { table: string; masterIdColumn: string }
> = {
  work_experiences: {
    table: "pp_work_experiences",
    masterIdColumn: "master_work_experience_id",
  },
  education: { table: "pp_education", masterIdColumn: "master_education_id" },
  certifications: {
    table: "pp_certifications",
    masterIdColumn: "master_certification_id",
  },
  languages: { table: "pp_languages", masterIdColumn: "master_language_id" },
  skills: { table: "pp_skills", masterIdColumn: "master_skill_id" },
};

export interface SelectionRow {
  masterId: string;
  included: boolean;
  displayOrder: number;
}

/** All existing selection rows for a profile + entity, keyed by master id. */
export async function listSelections(
  profileId: string,
  entity: SelectableEntity,
): Promise<SelectionRow[]> {
  await requireUserId(); // ownership enforced by RLS via the profile join
  const supabase = await createClient();
  const { table, masterIdColumn } = JUNCTION_CONFIG[entity];

  // "*" rather than a dynamic column-name template literal — Supabase's
  // typed query builder parses select strings as literal types at compile
  // time, which can't accept a runtime-variable column name.
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .eq("professional_profile_id", profileId);

  if (error) throw new DomainError(`Could not load profile selections: ${error.message}`);
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    return {
      masterId: record[masterIdColumn] as string,
      included: record.include as boolean,
      displayOrder: record.display_order as number,
    };
  });
}

/**
 * Include/exclude a master record in a Professional Profile. Never copies
 * the master record's fields — only a reference row + include flag.
 * Ownership of both the profile and the master row is enforced by RLS
 * (docs/SECURITY.md §2) — this function does not re-derive it, it relies on
 * the database rejecting a cross-tenant reference outright.
 */
export async function setSelection(
  profileId: string,
  entity: SelectableEntity,
  masterId: string,
  include: boolean,
  displayOrder = 0,
): Promise<void> {
  await requireUserId();
  const supabase = await createClient();
  const { table, masterIdColumn } = JUNCTION_CONFIG[entity];

  const { data: existing, error: findError } = await supabase
    .from(table)
    .select("id")
    .eq("professional_profile_id", profileId)
    .eq(masterIdColumn, masterId)
    .maybeSingle();

  if (findError) throw new DomainError(`Could not update selection: ${findError.message}`);

  if (existing) {
    const { error } = await supabase
      .from(table)
      .update({ include, display_order: displayOrder })
      .eq("id", (existing as { id: string }).id);
    if (error) throw new DomainError(`Could not update selection: ${error.message}`);
    return;
  }

  const { error } = await supabase.from(table).insert({
    professional_profile_id: profileId,
    [masterIdColumn]: masterId,
    include,
    display_order: displayOrder,
  });
  if (error) throw new DomainError(`Could not save selection: ${error.message}`);
}
