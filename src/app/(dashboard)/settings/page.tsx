import { getSettings } from "@/lib/domain/settings";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/features/settings/settings-form";
export default async function SettingsPage() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  const settings = await getSettings();
  return <SettingsForm initial={settings} email={user?.email ?? ""} confirmed={Boolean(user?.email_confirmed_at)} />;
}
