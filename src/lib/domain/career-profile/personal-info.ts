import "server-only";

import { createClient } from "@/lib/supabase/server";
import { ensureProfileRow, requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { PersonalInfoInput } from "@/lib/validations/career-profile";

export interface PersonalInfo {
  id: string;
  fullName: string | null;
  headline: string | null;
  location: string | null;
  phone: string | null;
  contactEmail: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  githubUrl: string | null;
  summary: string | null;
}

function mapRow(row: {
  id: string;
  full_name: string | null;
  headline: string | null;
  location: string | null;
  phone: string | null;
  contact_email: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  github_url: string | null;
  summary: string | null;
}): PersonalInfo {
  return {
    id: row.id,
    fullName: row.full_name,
    headline: row.headline,
    location: row.location,
    phone: row.phone,
    contactEmail: row.contact_email,
    linkedinUrl: row.linkedin_url,
    portfolioUrl: row.portfolio_url,
    githubUrl: row.github_url,
    summary: row.summary,
  };
}

export async function getPersonalInfo(): Promise<PersonalInfo | null> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("master_personal_info")
    .select(
      "id, full_name, headline, location, phone, contact_email, linkedin_url, portfolio_url, github_url, summary",
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new DomainError(`Could not load personal information: ${error.message}`);
  return data ? mapRow(data) : null;
}

export async function upsertPersonalInfo(
  input: PersonalInfoInput,
): Promise<PersonalInfo> {
  const userId = await requireUserId();
  await ensureProfileRow(userId);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("master_personal_info")
    .upsert(
      {
        user_id: userId,
        full_name: input.fullName ?? null,
        headline: input.headline ?? null,
        location: input.location ?? null,
        phone: input.phone ?? null,
        contact_email: input.contactEmail ?? null,
        linkedin_url: input.linkedinUrl ?? null,
        portfolio_url: input.portfolioUrl ?? null,
        github_url: input.githubUrl ?? null,
        summary: input.summary ?? null,
      },
      { onConflict: "user_id" },
    )
    .select(
      "id, full_name, headline, location, phone, contact_email, linkedin_url, portfolio_url, github_url, summary",
    )
    .single();

  if (error) throw new DomainError(`Could not save personal information: ${error.message}`);
  return mapRow(data);
}
