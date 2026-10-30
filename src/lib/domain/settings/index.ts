import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { defaultSettings, settingsSchema, type AccountSettings } from "@/lib/validations/settings";
export const getSettings = cache(async (): Promise<AccountSettings> => {
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("account_settings").select("timezone,job_sort").eq("user_id", userId).maybeSingle();
  if (error) throw new DomainError("Could not load account settings");
  return data ? settingsSchema.parse(data) : defaultSettings;
});
export async function saveSettings(input: AccountSettings) {
  const userId = await requireUserId();
  const client = await createClient();
  const { error } = await client.from("account_settings").upsert({ user_id: userId, ...settingsSchema.parse(input) });
  if (error) throw new DomainError("Could not save account settings");
}
export async function exportAccountData() {
  const userId = await requireUserId();
  const client = await createClient();
  const tables = ["profiles", "master_personal_info", "master_work_experiences", "master_education", "master_certifications", "master_skills", "master_languages", "professional_profiles", "documents", "applications", "favorites", "notes", "user_profiles", "ai_suggestions", "account_settings", "profile_sources", "cvs", "application_mail_events"];
  const result: Record<string, unknown> = { exportedAt: new Date().toISOString(), schemaVersion: 1 };
  for (const table of tables) {
    const rows: unknown[] = [];
    for (let offset=0; ; offset+=500) {
      const {data,error}=await client.from(table).select("*").eq(table === "profiles" ? "id" : "user_id",userId).order(table === "favorites" ? "job_id" : ["account_settings","user_profiles"].includes(table) ? "user_id" : "id").range(offset,offset+499);
      if(error) throw new DomainError("Could not export account data");
      rows.push(...(data ?? []));
      if(!data || data.length<500) break;
    }
    result[table] = rows;
  }
  const profiles = result.professional_profiles as { id: string }[];
  for (const table of ["pp_work_experiences", "pp_education", "pp_certifications", "pp_languages", "pp_skills"]) {
    if (!profiles.length) { result[table] = []; continue; }
    const rows: unknown[]=[];
    for(const profile of profiles) {
      for(let offset=0; ; offset+=500) {
        const {data,error}=await client.from(table).select("*").eq("professional_profile_id",profile.id).order("id").range(offset,offset+499);
        if(error) throw new DomainError("Could not export profile selections");
        rows.push(...(data ?? []));
        if(!data || data.length<500) break;
      }
    }
    result[table]=rows;
  }
  return result;
}
