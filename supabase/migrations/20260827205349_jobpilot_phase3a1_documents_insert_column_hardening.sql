-- Recovered hardening migration: authenticated clients may create only rows in
-- the initial uploaded state. Server actions advance the trust lifecycle.
revoke insert on jobpilot.documents from authenticated;
grant select, update (kind, original_filename, storage_bucket, storage_path,
  mime_type_declared, mime_type_detected, file_size_bytes, status,
  rejection_reason, extracted_text, text_extracted_at, updated_at, deleted_at)
  on jobpilot.documents to authenticated;
grant insert (id, user_id, kind, original_filename, storage_bucket, storage_path,
  mime_type_declared, mime_type_detected, file_size_bytes, status)
  on jobpilot.documents to authenticated;
