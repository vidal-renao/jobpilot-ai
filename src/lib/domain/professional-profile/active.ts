import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import type { SkillEvidence } from "@/lib/domain/matching/score";
import type { ProfileCandidate } from "@/lib/domain/matching/profile-match";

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

/** Every owned profile with its included skills (two queries in total), for best-of-profiles matching. */
export const getMatchCandidates = cache(async (): Promise<ProfileCandidate[]> => {
  const { userId, profiles } = await getActiveProfile();
  if (!profiles.length) return [];
  const client = await createClient();
  const { data: links, error: linkError } = await client.from("pp_skills")
    .select("professional_profile_id,master_skill_id").in("professional_profile_id", profiles.map((profile) => profile.id)).eq("include", true);
  if (linkError) throw new DomainError("Could not load profile skill references");
  const ids = [...new Set((links ?? []).map((link) => link.master_skill_id as string))];
  const { data: skills, error } = ids.length
    ? await client.from("master_skills").select("id,display_name").eq("user_id", userId).is("deleted_at", null).in("id", ids)
    : { data: [], error: null };
  if (error) throw new DomainError("Could not load owned skills");
  const byId = new Map((skills ?? []).map((skill) => [skill.id as string, skill as SkillEvidence]));
  return profiles.map((profile) => ({
    profile: { id: profile.id, name: profile.name, target_role: profile.target_role },
    skills: (links ?? []).filter((link) => link.professional_profile_id === profile.id).flatMap((link) => byId.get(link.master_skill_id as string) ?? []),
  }));
});
