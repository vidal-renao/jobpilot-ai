
import { getTranslator } from "@/lib/i18n/server";
import { loadPersonalInfo } from "@/app/(dashboard)/profile/actions";
import { PersonalInfoForm } from "@/components/features/profile/personal-info-form";
import { CommitmentForm } from "@/components/features/profile/commitment-form";
import { getWorkCommitment } from "@/lib/domain/career-profile/commitment";
import { listLanguages } from "@/lib/domain/career-profile/languages";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function PersonalInformationPage() {
  const t = await getTranslator();
  const [result, commitment, languages] = await Promise.all([loadPersonalInfo(), getWorkCommitment().catch(() => null), listLanguages().catch(() => [])]);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={t("Personal Information")}
        description={t("This is your Master Career Profile — the factual source of truth every Professional Profile draws from.")}
      />
      {result.success ? (
        <>
          <PersonalInfoForm initialValue={result.data} />
          {commitment && <CommitmentForm initialValue={commitment} languages={languages.filter((l) => l.proficiency !== "native").map((l) => ({ id: l.id, name: l.languageName, level: l.proficiency }))} />}
        </>
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
