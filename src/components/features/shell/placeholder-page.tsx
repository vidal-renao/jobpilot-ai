import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/sections/section-header";

export interface PlaceholderPageProps {
  title: string;
  description: string;
  icon: string;
  emptyHeading: string;
  emptyBody: string;
}

/**
 * Shared shell for nav destinations that don't have their feature built yet
 * this phase (Jobs, Applications, Documents, Profile, Help, Settings, More —
 * docs/ROADMAP.md Phases 2-5). Exists so every sidebar/tab link resolves to
 * a real, reachable route instead of a 404, without building the feature
 * itself — explicitly out of scope for Phase 2A.
 */
export function PlaceholderPage({
  title,
  description,
  icon,
  emptyHeading,
  emptyBody,
}: PlaceholderPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader title={title} description={description} />
      <EmptyState icon={icon} heading={emptyHeading} body={emptyBody} />
    </div>
  );
}
