import { getSettings } from "@/lib/domain/settings";
import { createClient } from "@/lib/supabase/server";
import { listMailConnections } from "@/lib/domain/mail-connections";
import { SettingsForm } from "@/components/features/settings/settings-form";
import { MailConnectionsCard } from "@/components/features/settings/mail-connections-card";
import { InstallApp } from "@/components/pwa/install-app";
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mail?: string }> }) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  // Mail connections are optional: Settings must keep working if that table is unavailable.
  const [settings, connections, params] = await Promise.all([getSettings(), listMailConnections().catch(() => []), searchParams]);
  return <div className="flex flex-col gap-6">
    <InstallApp />
    <SettingsForm initial={settings} email={user?.email ?? ""} confirmed={Boolean(user?.email_confirmed_at)} />
    <MailConnectionsCard connections={connections} status={params.mail ?? null} timezone={settings.timezone} />
  </div>;
}
