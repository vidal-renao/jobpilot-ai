
import { getTranslator } from "@/lib/i18n/server";
import { loadEducation } from "@/app/(dashboard)/profile/education/actions";
import { EducationSection } from "@/components/features/profile/education-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";
import { PortfolioSyncButton } from "@/components/features/portfolio/portfolio-sync-button";

export default async function EducationPage() {
  const t = await getTranslator();
  const result = await loadEducation();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Education")}
        description={t("Your education history, selectable into any Professional Profile.")}
        action={<PortfolioSyncButton />}
      />
      {result.success ? (
        <EducationSection key={JSON.stringify(result.data)} initialEntries={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
