-- Characterization of the captured live baseline, NOT approval of its known defects.
-- Exercises real PostgreSQL privileges and document ownership with synthetic users.
BEGIN;
DO $$ BEGIN
  IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN
    RAISE EXCEPTION 'Use the disposable local replay runner';
  END IF;
END $$;
INSERT INTO auth.users(id) VALUES
 ('a0000000-0000-4000-8000-00000000000a'),
 ('b0000000-0000-4000-8000-00000000000b');
INSERT INTO jobpilot.profiles(id) SELECT id FROM auth.users;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
INSERT INTO jobpilot.documents (id,user_id,kind,original_filename,mime_type_declared,file_size_bytes)
VALUES ('c0000000-0000-4000-8000-00000000000c','a0000000-0000-4000-8000-00000000000a',
 'resume_upload','synthetic.pdf','application/pdf',100);
DO $$ DECLARE n integer; BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobpilot.documents WHERE
    storage_path='a0000000-0000-4000-8000-00000000000a/c0000000-0000-4000-8000-00000000000c.pdf'
    AND status='uploaded' AND extracted_text IS NULL) THEN
    RAISE EXCEPTION 'Document path/defaults were not derived by the database';
  END IF;
  BEGIN
    UPDATE jobpilot.documents SET status='parsed';
    RAISE EXCEPTION 'Untrusted user updated system-owned document status';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO jobpilot.documents (user_id,original_filename,mime_type_declared,file_size_bytes,status)
    VALUES ('a0000000-0000-4000-8000-00000000000a','spoof.pdf','application/pdf',100,'parsed');
    RAISE EXCEPTION 'Untrusted user inserted system-owned status';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE jobpilot.documents SET deleted_at=now();
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Owner soft-delete failed'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM jobpilot.documents;
  IF n<>0 THEN RAISE EXCEPTION 'Document leaked to user B'; END IF;
  UPDATE jobpilot.documents SET deleted_at=NULL;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'User B modified user A document'; END IF;
  BEGIN
    INSERT INTO jobpilot.documents (user_id,original_filename,mime_type_declared,file_size_bytes)
    VALUES ('a0000000-0000-4000-8000-00000000000a','spoof.pdf','application/pdf',100);
    RAISE EXCEPTION 'User B spoofed document owner';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF NOT has_table_privilege('anon','jobpilot.job_matches','SELECT') THEN
    RAISE EXCEPTION 'Baseline changed: update known matching defect and baseline intentionally';
  END IF;
  IF has_table_privilege('authenticated','jobpilot.source_registry','SELECT') THEN
    RAISE EXCEPTION 'Baseline changed: review source_registry grant';
  END IF;
  RAISE NOTICE 'PASS: document ownership, trusted-column restrictions and known baseline grants';
END $$;
ROLLBACK;
