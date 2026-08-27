import { loadProfessionalProfiles } from "@/app/(dashboard)/profile/professional-profiles/actions";
import { ProfessionalProfilesSection } from "@/components/features/profile/professional-profiles-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function ProfessionalProfilesPage() {
  const result = await loadProfessionalProfiles();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Professional Profiles"
        description="Tailored views of your Master Career Profile — each one references your facts, never copies them."
      />
      {result.success ? (
        <ProfessionalProfilesSection initialProfiles={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
