import { getSettings } from "@/lib/domain/settings";
import { createClient } from "@/lib/supabase/server";
import { listMailConnections } from "@/lib/domain/mail-connections";
import { SettingsForm } from "@/components/features/settings/settings-form";
import { MailConnectionsCard } from "@/components/features/settings/mail-connections-card";
import { InstallApp } from "@/components/pwa/install-app";
import { PhoneNotificationsCard } from "@/components/features/settings/phone-notifications-card";
import { getNotificationTopic } from "@/lib/domain/notifications";
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mail?: string }> }) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  // Mail connections are optional: Settings must keep working if that table is unavailable.
  const [settings, connections, params, topic] = await Promise.all([getSettings(), listMailConnections().catch(() => []), searchParams, getNotificationTopic().catch(() => null)]);
  return <div className="flex flex-col gap-6">
    <InstallApp />
    <SettingsForm initial={settings} email={user?.email ?? ""} confirmed={Boolean(user?.email_confirmed_at)} />
    <PhoneNotificationsCard topic={topic} />
    <MailConnectionsCard connections={connections} status={params.mail ?? null} timezone={settings.timezone} />
  </div>;
}
