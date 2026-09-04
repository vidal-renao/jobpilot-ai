"use client";

import { useRef, useState, useTransition } from "react";

import {
  getDocumentDownloadUrl,
  removeDocument,
  uploadDocument,
} from "@/app/(dashboard)/documents/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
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
  const [documents, setDocuments] = useState(initialDocuments);
  const [kind, setKind] = useState<CareerDocument["kind"]>("resume_upload");
  const [message, setMessage] = useState<string | null>(null);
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

  function handleRemove(id: string) {
    if (!window.confirm("¿Quieres eliminar este documento?")) return;
    setMessage(null);
    startTransition(async () => {
      const result = await removeDocument(id);
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setDocuments((current) => current.filter((item) => item.id !== id));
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
            <label htmlFor="document-file" className="text-body-sm font-medium">
              Archivo PDF
            </label>
            <input
              ref={inputRef}
              id="document-file"
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              required
              className="h-12 rounded-md border border-outline-variant bg-white px-3 py-2 text-body-sm file:mr-3 file:rounded file:border-0 file:bg-surface-container file:px-3 file:py-1"
            />
            <p className="text-xs text-on-surface-variant">
              Máximo 5 MB. Se valida el tipo, la extensión y la firma interna.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="document-kind" className="text-body-sm font-medium">
              Tipo
            </label>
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
                  {label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={pending} className="h-12">
            <Icon name="add" aria-hidden />
            Subir documento
          </Button>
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
          heading="Todavía no hay documentos"
          body="Sube tu CV o certificados. Permanecerán privados y protegidos por tu sesión."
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
                  {KIND_LABELS[document.kind]} · {formatSize(document.fileSizeBytes)} ·{" "}
                  {document.status === "validated" ? "Validado" : document.status}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => handleDownload(document.id)}
                >
                  Abrir
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => handleRemove(document.id)}
                >
                  Eliminar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
