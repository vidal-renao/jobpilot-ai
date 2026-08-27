import { loadSkills } from "@/app/(dashboard)/profile/skills/actions";
import { SkillsSection } from "@/components/features/profile/skills-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function SkillsPage() {
  const result = await loadSkills();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Skills"
        description="Free-text skills for now — normalized for matching and dedup behind the scenes."
      />
      {result.success ? (
        <SkillsSection initialSkills={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
