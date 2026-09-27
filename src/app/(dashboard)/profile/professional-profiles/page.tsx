
import { getTranslator } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getActiveProfile } from "@/lib/domain/professional-profile/active";
import { loadProfessionalProfiles } from "@/app/(dashboard)/profile/professional-profiles/actions";
import { ProfessionalProfilesSection } from "@/components/features/profile/professional-profiles-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function ProfessionalProfilesPage() {
  const t = await getTranslator();
  const [result, { active }, client] = await Promise.all([loadProfessionalProfiles(), getActiveProfile(), createClient()]);
  const {data:jobs} = await client.from("jobs").select("position").eq("status","active").limit(500);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Professional Profiles")}
        description={t("Tailored views of your Master Career Profile — each one references your facts, never copies them.")}
      />
      {result.success ? (
        <ProfessionalProfilesSection initialProfiles={result.data} activeProfileId={active?.id ?? ""} roleSuggestions={[...new Set((jobs ?? []).map(job=>job.position))]} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
