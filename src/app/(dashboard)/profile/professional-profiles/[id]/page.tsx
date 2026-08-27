import { loadProfileEditorData } from "@/app/(dashboard)/profile/professional-profiles/actions";
import { ProfessionalProfileEditor } from "@/components/features/profile/professional-profile-editor";
import { ErrorState } from "@/components/ui/error-state";
import { SectionHeader } from "@/components/sections/section-header";

export default async function ProfessionalProfileEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await loadProfileEditorData(id);

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title={result.success ? result.data.profile.name : "Professional Profile"}
        description="Choose which Master Career Profile facts this Professional Profile references. Nothing here is copied — only referenced."
      />
      {result.success ? (
        <ProfessionalProfileEditor data={result.data} />
      ) : (
        <ErrorState message={result.error} />
      )}
    </div>
  );
}
