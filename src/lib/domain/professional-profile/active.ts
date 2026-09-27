import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { SkillEvidence } from "@/lib/domain/matching/score";

export const ACTIVE_PROFILE_COOKIE = "jobpilot-active-profile";
export const getActiveProfile = cache(async () => {
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("professional_profiles")
    .select("id,name,is_default,target_role,target_industry").eq("user_id", userId).is("deleted_at", null)
    .order("is_default", { ascending: false }).order("created_at");
  if (error) throw new DomainError("Could not load owned profiles");
  const profiles: { id: string; name: string; target_role: string | null; target_industry: string | null; is_default: boolean }[] = data ?? [];
  const requested = (await cookies()).get(ACTIVE_PROFILE_COOKIE)?.value;
  const active = profiles.find((profile) => profile.id === requested) ?? profiles[0] ?? null;
  return { userId, profiles, active };
});

export const getActiveSkills = cache(async (): Promise<SkillEvidence[]> => {
  const { userId, active } = await getActiveProfile();
  if (!active) return [];
  const client = await createClient();
  const { data: links, error: linkError } = await client.from("pp_skills")
    .select("master_skill_id").eq("professional_profile_id", active.id).eq("include", true);
  if (linkError) throw new DomainError("Could not load profile skill references");
  if (!links?.length) return [];
  const { data, error } = await client.from("master_skills").select("id,display_name")
    .eq("user_id", userId).is("deleted_at", null).in("id", links.map((link) => link.master_skill_id));
  if (error) throw new DomainError("Could not load owned skills");
  return data ?? [];
});
