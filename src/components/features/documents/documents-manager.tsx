"use client";
import { useI18n } from "@/lib/i18n/provider";


import { useRef, useState, useTransition } from "react";

import {
  getDocumentDownloadUrl,
  processResumeDocument,
  removeDocument,
  uploadDocument,
} from "@/app/(dashboard)/documents/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import type { CareerDocument } from "@/lib/domain/documents";

const KIND_LABELS: Record<CareerDocument["kind"], string> = {
  resume_upload: "Currículum",
  certificate: "Certificado",
  other: "Otro documento",
};

function formatSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function DocumentsManager({
  initialDocuments,
}: {
  initialDocuments: CareerDocument[];
}) {
  const t = useI18n();
  const [documents, setDocuments] = useState(initialDocuments);
  const [kind, setKind] = useState<CareerDocument["kind"]>("resume_upload");
  const [message, setMessage] = useState<string | null>(null);
  const [documentToRemove, setDocumentToRemove] = useState<CareerDocument | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleUpload(formData: FormData) {
    setMessage(null);
    startTransition(async () => {
      const result = await uploadDocument(formData);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setDocuments((current) => [
        result.data,
        ...current.filter((item) => item.id !== result.data.id),
      ]);
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Documento validado y guardado de forma privada.");
    });
  }

  function handleDownload(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await getDocumentDownloadUrl(id);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      window.location.assign(result.data);
    });
  }

  function handleProcess(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await processResumeDocument(id);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setDocuments((current) => current.map((item) => item.id === id ? result.data : item));
      setMessage("Texto del currículum extraído. El siguiente paso será revisar los datos detectados.");
    });
  }

  function handleRemove(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await removeDocument(id);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setDocuments((current) => current.filter((item) => item.id !== id));
      setDocumentToRemove(null);
      setMessage("Documento eliminado.");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        action={handleUpload}
        className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
          <div className="flex flex-col gap-1">
            <label htmlFor="document-file" className="text-body-sm font-medium">{t("Archivo PDF")}</label>
            <input
              ref={inputRef}
              id="document-file"
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              required
              className="h-12 rounded-md border border-outline-variant bg-white px-3 py-2 text-body-sm file:mr-3 file:rounded file:border-0 file:bg-surface-container file:px-3 file:py-1"
            />
            <p className="text-xs text-on-surface-variant">{t("Máximo 5 MB. Se valida el tipo, la extensión y la firma interna.")}</p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="document-kind" className="text-body-sm font-medium">{t("Tipo")}</label>
            <select
              id="document-kind"
              name="kind"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as CareerDocument["kind"])
              }
              className="h-12 rounded-md border border-outline-variant bg-white px-3"
            >
              {Object.entries(KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={pending} className="h-12">
            <Icon name="add" aria-hidden />{t("Subir documento")}</Button>
        </div>
      </form>

      {message && (
        <p role="status" className="rounded-md bg-surface-container px-4 py-3 text-body-sm">
          {message}
        </p>
      )}

      {documents.length === 0 ? (
        <EmptyState
          icon="description"
          heading={t("Todavía no hay documentos")}
          body={t("Sube tu CV o certificados. Permanecerán privados y protegidos por tu sesión.")}
        />
      ) : (
        <ul className="grid gap-3">
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-white p-4 sm:flex-row sm:items-center"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-surface-container">
                <Icon name="description" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{document.originalFilename}</p>
                <p className="text-body-sm text-on-surface-variant">
                  {t(KIND_LABELS[document.kind])} · {formatSize(document.fileSizeBytes)} ·{" "}
                  {document.status === "validated" ? t("Validado") : document.status}
                </p>
              </div>
              <div className="flex gap-2">
                {document.kind === "resume_upload" && (
                  <Button
                    type="button"
                    disabled={pending}
                    onClick={() => handleProcess(document.id)}
                  >
                    {document.textExtractedAt ? t("Volver a analizar") : t("Analizar CV")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => handleDownload(document.id)}
                >{t("Abrir")}</Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => setDocumentToRemove(document)}
                >{t("Eliminar")}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={documentToRemove !== null}
        onClose={() => setDocumentToRemove(null)}
        title={t("Eliminar documento")}
      >
        <p className="text-body-md text-on-surface-variant">{t("¿Quieres eliminar")}{documentToRemove?.originalFilename}{t("? Dejará de aparecer en tu cuenta.")}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setDocumentToRemove(null)}>{t("Cancelar")}</Button>
          <Button
            type="button"
            variant="destructive"
            loading={pending}
            onClick={() => documentToRemove && handleRemove(documentToRemove.id)}
          >{t("Eliminar")}</Button>
        </div>
      </Modal>
    </div>
  );
}
