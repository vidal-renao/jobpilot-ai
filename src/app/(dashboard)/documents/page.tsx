
import { getTranslator } from "@/lib/i18n/server";
import { DocumentsManager } from "@/components/features/documents/documents-manager";
import { ErrorState } from "@/components/ui/error-state";
import { listDocuments } from "@/lib/domain/documents";

export default async function DocumentsPage() {
  const t = await getTranslator();
  let documents;
  try {
    documents = await listDocuments();
  } catch {
    return (
      <ErrorState message="No pudimos cargar tus documentos. Inténtalo de nuevo." />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-label-caps uppercase text-secondary">{t("Documentos privados")}</p>
        <h1 className="mt-2 text-headline-lg font-semibold">{t("CV y certificados")}</h1>
        <p className="mt-2 max-w-3xl text-body-md text-on-surface-variant">{t("Sube archivos PDF protegidos. JobPilot valida el documento antes de permitir cualquier procesamiento o extracción.")}</p>
      </header>
      <DocumentsManager initialDocuments={documents} />
    </div>
  );
}
