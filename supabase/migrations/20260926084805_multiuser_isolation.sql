-- Forward-only hardening. Preserve all legacy data; no other app's objects change.
REVOKE ALL ON jobpilot.job_matches FROM anon, authenticated;
DROP POLICY public_read_job_matches ON jobpilot.job_matches;
COMMENT ON TABLE jobpilot.job_matches IS 'Legacy global scores retained for audit only. Never expose as personal matches. The app computes skill coverage per owned professional profile at request time.';

GRANT SELECT (slug,name,ingestion_mode,status,last_ingested_at) ON jobpilot.source_registry TO authenticated;
-- Ingestion metadata can contain mailbox details. Expose aggregate health only.
REVOKE SELECT ON jobpilot.search_runs FROM anon, authenticated;
GRANT SELECT (started_at,completed_at,jobs_discovered,jobs_validated,jobs_active)
ON jobpilot.search_runs TO authenticated;
-- Owners must retain access to the vacancy attached to their application after expiry.
CREATE POLICY jobs_read_application_history ON jobpilot.jobs FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM jobpilot.applications a
  WHERE a.job_id = jobs.id AND a.user_id = (SELECT auth.uid())));

-- Immutable evidence once uploaded. Restrictive policies also protect this bucket
-- from permissive policies belonging to other apps on the shared storage table.
DROP POLICY jobpilot_documents_update_own ON storage.objects;
CREATE POLICY jobpilot_documents_read_boundary ON storage.objects AS RESTRICTIVE
FOR SELECT TO authenticated USING (bucket_id <> 'jobpilot-documents' OR EXISTS (
  SELECT 1 FROM jobpilot.documents d WHERE d.storage_path = name
  AND d.user_id = (SELECT auth.uid()) AND d.deleted_at IS NULL));
CREATE POLICY jobpilot_documents_insert_boundary ON storage.objects AS RESTRICTIVE
FOR INSERT TO authenticated WITH CHECK (bucket_id <> 'jobpilot-documents' OR EXISTS (
  SELECT 1 FROM jobpilot.documents d WHERE d.storage_path = name
  AND d.user_id = (SELECT auth.uid()) AND d.deleted_at IS NULL AND d.status = 'uploaded'));
CREATE POLICY jobpilot_documents_update_boundary ON storage.objects AS RESTRICTIVE
FOR UPDATE TO authenticated USING (bucket_id <> 'jobpilot-documents')
WITH CHECK (bucket_id <> 'jobpilot-documents');
CREATE POLICY jobpilot_documents_delete_boundary ON storage.objects AS RESTRICTIVE
FOR DELETE TO authenticated USING (bucket_id <> 'jobpilot-documents');
CREATE POLICY jobpilot_documents_anon_boundary ON storage.objects AS RESTRICTIVE
FOR ALL TO anon USING (bucket_id <> 'jobpilot-documents')
WITH CHECK (bucket_id <> 'jobpilot-documents');

-- Provenance is system-owned; the user can only review a suggestion.
REVOKE INSERT, UPDATE ON jobpilot.ai_suggestions FROM authenticated;
GRANT UPDATE (status, reviewed_value, reviewed_at, reviewed_by) ON jobpilot.ai_suggestions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON jobpilot.ai_suggestions TO service_role;
DROP POLICY ai_suggestions_insert_own ON jobpilot.ai_suggestions;
ALTER TABLE jobpilot.ai_suggestions DROP CONSTRAINT ai_suggestions_review_consistency;
ALTER TABLE jobpilot.ai_suggestions ADD CONSTRAINT ai_suggestions_review_consistency CHECK (
  (status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL AND reviewed_value IS NULL)
  OR (status <> 'pending' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL
    AND reviewed_by = user_id AND (status <> 'edited_and_approved' OR reviewed_value IS NOT NULL)));
ALTER TABLE jobpilot.documents ADD CONSTRAINT documents_owner_id_unique UNIQUE (user_id, id);
ALTER TABLE jobpilot.ai_suggestions DROP CONSTRAINT ai_suggestions_source_document_id_fkey;
ALTER TABLE jobpilot.ai_suggestions ADD CONSTRAINT ai_suggestions_owned_document_fk
FOREIGN KEY (user_id, source_document_id) REFERENCES jobpilot.documents(user_id, id);

CREATE FUNCTION jobpilot.require_approved_source() RETURNS trigger LANGUAGE plpgsql
SET search_path = '' AS $$
BEGIN
  IF NEW.source = 'ai_extracted_approved' THEN
    IF NEW.source_suggestion_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM jobpilot.ai_suggestions s WHERE s.id = NEW.source_suggestion_id
      AND s.user_id = NEW.user_id AND s.status IN ('approved','edited_and_approved')
      AND s.reviewed_by = NEW.user_id AND s.reviewed_at IS NOT NULL
      AND s.target_table = TG_TABLE_NAME) THEN
      RAISE EXCEPTION 'Approved owned suggestion required' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.source_suggestion_id IS NOT NULL THEN
    RAISE EXCEPTION 'User-entered fact cannot claim AI provenance' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION jobpilot.require_approved_source() FROM PUBLIC;
CREATE TRIGGER master_skills_approved_source BEFORE INSERT OR UPDATE ON jobpilot.master_skills FOR EACH ROW EXECUTE FUNCTION jobpilot.require_approved_source();
CREATE TRIGGER master_languages_approved_source BEFORE INSERT OR UPDATE ON jobpilot.master_languages FOR EACH ROW EXECUTE FUNCTION jobpilot.require_approved_source();
CREATE TRIGGER master_work_experiences_approved_source BEFORE INSERT OR UPDATE ON jobpilot.master_work_experiences FOR EACH ROW EXECUTE FUNCTION jobpilot.require_approved_source();
CREATE TRIGGER master_education_approved_source BEFORE INSERT OR UPDATE ON jobpilot.master_education FOR EACH ROW EXECUTE FUNCTION jobpilot.require_approved_source();
CREATE TRIGGER master_certifications_approved_source BEFORE INSERT OR UPDATE ON jobpilot.master_certifications FOR EACH ROW EXECUTE FUNCTION jobpilot.require_approved_source();
