
import { getTranslator } from "@/lib/i18n/server";
import { loadPersonalInfo } from "@/app/(dashboard)/profile/actions";
import { PersonalInfoForm } from "@/components/features/profile/personal-info-form";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function PersonalInformationPage() {
  const t = await getTranslator();
  const result = await loadPersonalInfo();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Personal Information")}
        description={t("This is your Master Career Profile — the factual source of truth every Professional Profile draws from.")}
      />
      {result.success ? (
        <PersonalInfoForm initialValue={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
