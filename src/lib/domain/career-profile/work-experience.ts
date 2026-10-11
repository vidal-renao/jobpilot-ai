import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { WorkExperienceInput } from "@/lib/validations/career-profile";

export interface WorkExperience {
  id: string;
  company: string;
  title: string;
  location: string | null;
  employmentType: string | null;
  startDate: string | null;
  periodLabel: string | null;
  endDate: string | null;
  description: string | null;
  achievements: string[];
  /** Imported (and kept in sync) from the user's portfolio. */
  fromPortfolio: boolean;
}

const SELECT_COLUMNS =
  "id, company, title, location, employment_type, start_date, period_label, end_date, description, achievements, source";

function mapRow(row: {
  id: string;
  company: string;
  title: string;
  location: string | null;
  employment_type: string | null;
  start_date: string | null;
  period_label: string | null;
  end_date: string | null;
  description: string | null;
  achievements: unknown;
  source?: string | null;
}): WorkExperience {
  return {
    id: row.id,
    company: row.company,
    title: row.title,
    location: row.location,
    employmentType: row.employment_type,
    startDate: row.start_date,
    periodLabel: row.period_label,
    endDate: row.end_date,
    description: row.description,
    achievements: Array.isArray(row.achievements)
      ? (row.achievements as string[])
      : [],
    fromPortfolio: row.source === "portfolio_sync",
  };
}

/** Most recent first by the first year in the start date or the period label ("Desde julio de 2023"). */
export function chronologicalYear(entry: { startDate: string | null; periodLabel: string | null }) {
  return Number((entry.startDate ?? entry.periodLabel ?? "").match(/\b(19|20)\d{2}\b/)?.[0] ?? 0);
}

export async function listWorkExperiences(): Promise<WorkExperience[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_work_experiences")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("period_label", { ascending: false, nullsFirst: false });

  if (error) throw new DomainError(`Could not load work experience: ${error.message}`);
  return (data ?? []).map(mapRow).sort((a, b) => chronologicalYear(b) - chronologicalYear(a));
}

export async function createWorkExperience(
  input: WorkExperienceInput,
): Promise<WorkExperience> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_work_experiences")
    .insert({
      user_id: userId,
      company: input.company,
      title: input.title,
      location: input.location ?? null,
      employment_type: input.employmentType ?? null,
      start_date: input.startDate ?? null,
      period_label: input.periodLabel ?? null,
      end_date: input.currentlyWorkHere ? null : (input.endDate ?? null),
      description: input.description ?? null,
      achievements: input.achievements,
    })
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not add work experience: ${error.message}`);
  return mapRow(data);
}

export async function updateWorkExperience(
  id: string,
  input: WorkExperienceInput,
): Promise<WorkExperience> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_work_experiences")
    .update({
      company: input.company,
      title: input.title,
      location: input.location ?? null,
      employment_type: input.employmentType ?? null,
      start_date: input.startDate ?? null,
      period_label: input.periodLabel ?? null,
      end_date: input.currentlyWorkHere ? null : (input.endDate ?? null),
      description: input.description ?? null,
      achievements: input.achievements,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) throw new DomainError(`Could not update work experience: ${error.message}`);
  if (!data) throw new DomainError("Work experience not found.", "not_found");
  return mapRow(data);
}

export async function softDeleteWorkExperience(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("master_work_experiences")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove work experience: ${error.message}`);
}
