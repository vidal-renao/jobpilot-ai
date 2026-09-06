import "server-only";

import { extractPdfText } from "@/lib/ai/parsing/document";
import { ensureProfileRow, requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { createClient } from "@/lib/supabase/server";
import {
  DOCUMENT_BUCKET,
  type DocumentKind,
} from "@/lib/validations/documents";

export interface CareerDocument {
  id: string;
  kind: DocumentKind;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  status: string;
  rejectionReason: string | null;
  textExtractedAt: string | null;
  createdAt: string;
}

const SELECT_COLUMNS =
  "id,kind,original_filename,mime_type_detected,file_size_bytes,status,rejection_reason,text_extracted_at,created_at";

function mapDocument(row: {
  id: string;
  kind: DocumentKind;
  original_filename: string;
  mime_type_detected: string | null;
  file_size_bytes: number | string;
  status: string;
  rejection_reason: string | null;
  text_extracted_at: string | null;
  created_at: string;
}): CareerDocument {
  return {
    id: row.id,
    kind: row.kind,
    originalFilename: row.original_filename,
    mimeType: row.mime_type_detected ?? "application/pdf",
    fileSizeBytes: Number(row.file_size_bytes),
    status: row.status,
    rejectionReason: row.rejection_reason,
    textExtractedAt: row.text_extracted_at,
    createdAt: row.created_at,
  };
}

export async function extractDocumentText(id: string): Promise<CareerDocument> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("id,user_id,kind,storage_bucket,storage_path,status,deleted_at")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .single();

  if (error || !document) throw new DomainError("Documento no encontrado.", "not_found");
  if (document.kind !== "resume_upload") {
    throw new DomainError("La extracción de perfil solo está disponible para currículums.", "validation_failed");
  }
  if (!['validated', 'processing'].includes(document.status)) {
    throw new DomainError("El documento todavía no está listo para analizarse.", "validation_failed");
  }

  await supabase
    .from("documents")
    .update({ status: "processing", rejection_reason: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  const { data: file, error: downloadError } = await supabase.storage
    .from(document.storage_bucket)
    .download(document.storage_path);

  if (downloadError || !file) {
    await supabase.from("documents").update({ status: "failed", rejection_reason: "storage_download_failed" }).eq("id", id).eq("user_id", userId);
    throw new DomainError(`Could not download document: ${downloadError?.message ?? "missing file"}`);
  }

  try {
    const { text } = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
    const extractedAt = new Date().toISOString();
    const { data, error: updateError } = await supabase
      .from("documents")
      .update({
        extracted_text: text,
        text_extracted_at: extractedAt,
        status: "validated",
        rejection_reason: null,
        updated_at: extractedAt,
      })
      .eq("id", id)
      .eq("user_id", userId)
      .select(SELECT_COLUMNS)
      .single();

    if (updateError || !data) throw new DomainError(`Could not save extracted text: ${updateError?.message ?? "missing row"}`);
    return mapDocument(data as Parameters<typeof mapDocument>[0]);
  } catch (extractionError) {
    await supabase
      .from("documents")
      .update({ status: "failed", rejection_reason: "text_extraction_failed", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId);
    throw extractionError;
  }
}

export async function listDocuments(): Promise<CareerDocument[]> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) throw new DomainError(`Could not load documents: ${error.message}`);
  return (data ?? []).map((row) => mapDocument(row as Parameters<typeof mapDocument>[0]));
}

export async function storeValidatedPdf(
  file: File,
  kind: DocumentKind,
): Promise<CareerDocument> {
  const userId = await requireUserId();
  await ensureProfileRow(userId);
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const storagePath = `${userId}/${id}.pdf`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  const header = new TextDecoder("ascii").decode(bytes.slice(0, 5));
  if (header !== "%PDF-") {
    throw new DomainError(
      "El contenido del archivo no corresponde a un PDF válido.",
      "validation_failed",
    );
  }

  const { error: metadataError } = await supabase.from("documents").insert({
    id,
    user_id: userId,
    kind,
    original_filename: file.name,
    storage_bucket: DOCUMENT_BUCKET,
    storage_path: storagePath,
    mime_type_declared: file.type,
    mime_type_detected: "application/pdf",
    file_size_bytes: file.size,
    status: "validating",
  });

  if (metadataError) {
    throw new DomainError(`Could not save document metadata: ${metadataError.message}`);
  }

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENT_BUCKET)
    .upload(storagePath, bytes, {
      contentType: "application/pdf",
      upsert: false,
      cacheControl: "3600",
    });

  if (uploadError) {
    await supabase
      .from("documents")
      .update({ status: "failed", rejection_reason: "storage_upload_failed" })
      .eq("id", id)
      .eq("user_id", userId);
    throw new DomainError(`Could not upload document: ${uploadError.message}`);
  }

  const { data, error } = await supabase
    .from("documents")
    .update({ status: "validated", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SELECT_COLUMNS)
    .single();

  if (error) {
    await supabase.storage.from(DOCUMENT_BUCKET).remove([storagePath]);
    await supabase
      .from("documents")
      .update({ status: "failed", rejection_reason: "metadata_finalize_failed" })
      .eq("id", id)
      .eq("user_id", userId);
    throw new DomainError(`Could not save document metadata: ${error.message}`);
  }

  return mapDocument(data as Parameters<typeof mapDocument>[0]);
}

export async function createDocumentDownloadUrl(id: string): Promise<string> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("storage_bucket,storage_path")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .single();

  if (error || !document) {
    throw new DomainError("Documento no encontrado.", "not_found");
  }

  const { data, error: signedUrlError } = await supabase.storage
    .from(document.storage_bucket)
    .createSignedUrl(document.storage_path, 300);

  if (signedUrlError) {
    throw new DomainError(
      `Could not create document URL: ${signedUrlError.message}`,
    );
  }
  return data.signedUrl;
}

export async function softDeleteDocument(id: string): Promise<void> {
  const userId = await requireUserId();
  const supabase = await createClient();
  const { error } = await supabase
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new DomainError(`Could not remove document: ${error.message}`);
}
