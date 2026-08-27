import { PlaceholderPage } from "@/components/features/shell/placeholder-page";

export default function CvsPage() {
  return (
    <PlaceholderPage
      title="CVs"
      description="Generate and download tailored CVs from any Professional Profile."
      icon="description"
      emptyHeading="CV generation isn't built yet"
      emptyBody="Template-based CV rendering ships in a later phase (docs/ROADMAP.md Phase 4, ADR-002)."
    />
  );
}
