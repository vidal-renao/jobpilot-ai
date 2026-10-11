
import { getTranslator } from "@/lib/i18n/server";
import { loadSkills } from "@/app/(dashboard)/profile/skills/actions";
import { SkillsSection } from "@/components/features/profile/skills-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";
import { PortfolioSyncButton } from "@/components/features/portfolio/portfolio-sync-button";

export default async function SkillsPage() {
  const t = await getTranslator();
  const result = await loadSkills();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Skills")}
        description={t("Free-text skills for now — normalized for matching and dedup behind the scenes.")}
        action={<PortfolioSyncButton />}
      />
      {result.success ? (
        <SkillsSection key={JSON.stringify(result.data)} initialSkills={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
