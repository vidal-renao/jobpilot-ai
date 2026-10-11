import { loadInbox } from "@/lib/domain/applications/inbox";
import { ApplicationInbox } from "@/components/features/applications/application-inbox";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const inbox = await loadInbox();
  return <ApplicationInbox {...inbox} />;
}
