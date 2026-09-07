"use server";

import { revalidatePath } from "next/cache";

import {
  createDocumentDownloadUrl,
  extractDocumentText,
  softDeleteDocument,
  storeValidatedPdf,
  type CareerDocument,
} from "@/lib/domain/documents";
import {
  actionError,
  actionErrorFromUnknown,
  actionOk,
  type ActionResult,
} from "@/lib/domain/shared/action-result";
import {
  documentKindSchema,
  validatePdfFile,
} from "@/lib/validations/documents";

export async function uploadDocument(
  formData: FormData,
): Promise<ActionResult<CareerDocument>> {
  const file = formData.get("file");
  const kind = documentKindSchema.safeParse(formData.get("kind"));
  if (!(file instanceof File)) return actionError("Selecciona un archivo PDF.");
  if (!kind.success) return actionError("Selecciona un tipo de documento válido.");

  const validationError = validatePdfFile(file);
  if (validationError) return actionError(validationError);

  try {
    const document = await storeValidatedPdf(file, kind.data);
    revalidatePath("/documents");
    return actionOk(document);
  } catch (error) {
    return actionErrorFromUnknown(error, "No pudimos subir el documento.");
  }
}

export async function processResumeDocument(id: string): Promise<ActionResult<CareerDocument>> {
  try {
    const document = await extractDocumentText(id);
    revalidatePath("/documents");
    return actionOk(document);
  } catch (error) {
    return actionErrorFromUnknown(error, "No pudimos analizar el currículum.");
  }
}

export async function getDocumentDownloadUrl(
  id: string,
): Promise<ActionResult<string>> {
  try {
    return actionOk(await createDocumentDownloadUrl(id));
  } catch (error) {
    return actionErrorFromUnknown(error, "No pudimos abrir el documento.");
  }
}

export async function removeDocument(id: string): Promise<ActionResult<null>> {
  try {
    await softDeleteDocument(id);
    revalidatePath("/documents");
    return actionOk(null);
  } catch (error) {
    return actionErrorFromUnknown(error, "No pudimos eliminar el documento.");
  }
}
