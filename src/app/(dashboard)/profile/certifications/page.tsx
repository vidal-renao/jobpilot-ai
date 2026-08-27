import { loadCertifications } from "@/app/(dashboard)/profile/certifications/actions";
import { CertificationsSection } from "@/components/features/profile/certifications-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function CertificationsPage() {
  const result = await loadCertifications();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Certifications"
        description="Your certifications, selectable into any Professional Profile."
      />
      {result.success ? (
        <CertificationsSection initialEntries={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
