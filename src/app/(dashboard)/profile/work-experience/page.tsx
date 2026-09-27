
import { getTranslator } from "@/lib/i18n/server";
import { loadWorkExperiences } from "@/app/(dashboard)/profile/work-experience/actions";
import { WorkExperienceSection } from "@/components/features/profile/work-experience-section";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function WorkExperiencePage() {
  const t = await getTranslator();
  const result = await loadWorkExperiences();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Work Experience")}
        description={t("Every role you add here can be selected into any Professional Profile.")}
      />
      {result.success ? (
        <WorkExperienceSection initialEntries={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
