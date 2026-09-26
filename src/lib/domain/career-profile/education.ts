import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { EducationInput } from "@/lib/validations/career-profile";

export interface Education {
  id: string;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
}

const SELECT_COLUMNS =
  "id, institution, degree, field_of_study, start_date, end_date, description";

function mapRow(row: {
  id: string;
  institution: string;
  degree: string | null;
  field_of_study: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
}): Education {
  return {
    id: row.id,
    institution: row.institution ?? "",
    degree: row.degree,
    fieldOfStudy: row.field_of_study,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description,
  };
}

export async function listEducation(): Promise<Education[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_education")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("start_date", { ascending: false, nullsFirst: false });

  if (error) throw new DomainError(`Could not load education: ${error.message}`);
  return (data ?? []).map(mapRow);
}

export async function createEducation(input: EducationInput): Promise<Education> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_education")
    .insert({
      user_id: userId,
      institution: input.institution ?? null,
      degree: input.degree ?? null,
      field_of_study: input.fieldOfStudy ?? null,
      start_date: input.startDate ?? null,
      end_date: input.endDate ?? null,
      description: input.description ?? null,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not add education: ${error.message}`);
  return mapRow(data);
}

export async function updateEducation(
  id: string,
  input: EducationInput,
): Promise<Education> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_education")
    .update({
      institution: input.institution ?? null,
      degree: input.degree ?? null,
      field_of_study: input.fieldOfStudy ?? null,
      start_date: input.startDate ?? null,
      end_date: input.endDate ?? null,
      description: input.description ?? null,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update education: ${error.message}`);
  if (!data) throw new DomainError("Education entry not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteEducation(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("master_education")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove education: ${error.message}`);
}
