-- Phase 3A.1 hardening: authenticated previously held table-wide INSERT on
-- jobpilot.documents (i.e. INSERT privilege on every column, including
-- system-owned ones). This let a client fabricate status/extracted_text/
-- mime_type_detected/rejection_reason/text_extracted_at on the very first
-- INSERT of their own row. Replace with column-restricted INSERT covering
-- only genuinely user-controlled input metadata. System-owned columns keep
-- their DB defaults (status='uploaded', mime_type_detected/rejection_reason/
-- extracted_text/text_extracted_at=null) or are overwritten unconditionally
-- by the existing before-insert trigger (storage_bucket/storage_path).

revoke insert on jobpilot.documents from authenticated;

grant insert (
  id,
  user_id,
  kind,
  original_filename,
  mime_type_declared,
  file_size_bytes
) on jobpilot.documents to authenticated;
