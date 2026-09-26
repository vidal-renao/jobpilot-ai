import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

import { DomainError } from "@/lib/domain/shared/errors";

const MAX_EXTRACTED_CHARACTERS = 200_000;

export async function extractPdfText(bytes: Uint8Array): Promise<{
  text: string;
  totalPages: number;
}> {
  try {
    const pdf = await getDocumentProxy(bytes);
    const result = await extractText(pdf, { mergePages: true }).finally(() => pdf.loadingTask.destroy());
    const text = result.text.replace(/\u0000/g, "").trim();

    if (!text) {
      throw new DomainError(
        "No encontramos texto seleccionable en el PDF. Prueba con un CV exportado desde Word o Google Docs.",
        "validation_failed",
      );
    }

    return {
      text: text.slice(0, MAX_EXTRACTED_CHARACTERS),
      totalPages: result.totalPages,
    };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError(
      "No pudimos leer este PDF. Comprueba que no esté dañado o protegido con contraseña.",
      "validation_failed",
    );
  }
}

/** Parse before upload; scanned certificates may legitimately contain no text. */
export async function validatePdfStructure(bytes: Uint8Array): Promise<void> {
  try {
    const pdf = await getDocumentProxy(bytes);
    try {
      if (pdf.numPages < 1 || pdf.numPages > 100) throw new Error("page limit");
    } finally { await pdf.loadingTask.destroy(); }
  } catch {
    throw new DomainError("PDF no válido, protegido o con más de 100 páginas.", "validation_failed");
  }
}
