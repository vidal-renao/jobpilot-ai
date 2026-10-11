
import { getTranslator } from "@/lib/i18n/server";
import { loadCertifications } from "@/app/(dashboard)/profile/certifications/actions";
import { CertificationsSection } from "@/components/features/profile/certifications-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";
import { PortfolioSyncButton } from "@/components/features/portfolio/portfolio-sync-button";

export default async function CertificationsPage() {
  const t = await getTranslator();
  const result = await loadCertifications();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Certifications")}
        description={t("Your certifications, selectable into any Professional Profile.")}
        action={<PortfolioSyncButton />}
      />
      {result.success ? (
        <CertificationsSection key={JSON.stringify(result.data)} initialEntries={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
