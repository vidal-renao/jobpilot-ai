
import { getTranslator } from "@/lib/i18n/server";
import { loadLanguages } from "@/app/(dashboard)/profile/languages/actions";
import { LanguagesSection } from "@/components/features/profile/languages-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";
import { PortfolioSyncButton } from "@/components/features/portfolio/portfolio-sync-button";

export default async function LanguagesPage() {
  const t = await getTranslator();
  const result = await loadLanguages();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Languages")}
        description={t("Languages you speak, selectable into any Professional Profile.")}
        action={<PortfolioSyncButton />}
      />
      {result.success ? (
        <LanguagesSection key={JSON.stringify(result.data)} initialEntries={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
