import { z } from "zod";

export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_BUCKET = "jobpilot-documents";

export const documentKindSchema = z.enum([
  "resume_upload",
  "certificate",
  "other",
]);

export type DocumentKind = z.infer<typeof documentKindSchema>;

export function validatePdfFile(file: File): string | null {
  if (file.size === 0) return "El archivo está vacío.";
  if (file.size > DOCUMENT_MAX_BYTES) return "El PDF no puede superar 5 MB.";
  if (file.type !== "application/pdf") return "Solo se permiten archivos PDF.";
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return "La extensión del archivo debe ser .pdf.";
  }
  if (file.name.length > 200) return "El nombre del archivo es demasiado largo.";
  return null;
}
