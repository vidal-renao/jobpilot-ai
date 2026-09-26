BEGIN;
DO $$ BEGIN
 IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF;
END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-00000000000a'), ('b0000000-0000-4000-8000-00000000000b');
INSERT INTO jobpilot.profiles(id) SELECT id FROM auth.users;
INSERT INTO jobpilot.sectors(id,slug,name) VALUES ('10000000-0000-4000-8000-000000000001','test','Test');
INSERT INTO jobpilot.companies(id,slug,name) VALUES ('10000000-0000-4000-8000-000000000002','test','Test');
INSERT INTO jobpilot.jobs(id,fingerprint,company_id,sector_id,position,location,source_name,source_url,direct_job_url,status)
VALUES ('10000000-0000-4000-8000-000000000003','test','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Test','Test','Test','https://example.test','https://example.test','expired');
INSERT INTO jobpilot.applications(user_id,job_id) VALUES ('a0000000-0000-4000-8000-00000000000a','10000000-0000-4000-8000-000000000003');
INSERT INTO jobpilot.documents(id,user_id,original_filename,mime_type_declared,file_size_bytes) VALUES
 ('c0000000-0000-4000-8000-00000000000c','a0000000-0000-4000-8000-00000000000a','test.pdf','application/pdf',100);
INSERT INTO jobpilot.ai_suggestions(id,user_id,kind,source_document_id,proposed_value,provider,model,prompt_version,target_table)
VALUES ('d0000000-0000-4000-8000-00000000000d','a0000000-0000-4000-8000-00000000000a','document_extraction','c0000000-0000-4000-8000-00000000000c','{}','test','test','test','master_skills');
DO $$ BEGIN
 BEGIN
  INSERT INTO jobpilot.ai_suggestions(user_id,kind,source_document_id,proposed_value,provider,model,prompt_version)
  VALUES ('b0000000-0000-4000-8000-00000000000b','document_extraction','c0000000-0000-4000-8000-00000000000c','{}','test','test','test');
  RAISE EXCEPTION 'Cross-owner document provenance accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-00000000000a"}',true);
DO $$ DECLARE n int; BEGIN
 BEGIN PERFORM 1 FROM jobpilot.job_matches; RAISE EXCEPTION 'Global scores exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM 1 FROM jobpilot.source_registry;
 BEGIN PERFORM metadata FROM jobpilot.search_runs; RAISE EXCEPTION 'Mailbox metadata exposed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT count(*) FROM jobpilot.jobs) <> 1 THEN RAISE EXCEPTION 'Owner lost expired application vacancy'; END IF;
 INSERT INTO jobpilot.favorites(user_id,job_id) VALUES (auth.uid(),'10000000-0000-4000-8000-000000000003');
 INSERT INTO jobpilot.notes(user_id,job_id,body) VALUES (auth.uid(),'10000000-0000-4000-8000-000000000003','Private');
 INSERT INTO jobpilot.user_profiles(user_id,skills) VALUES (auth.uid(),ARRAY['SQL']);
 INSERT INTO storage.objects(bucket_id,name) VALUES ('jobpilot-documents','a0000000-0000-4000-8000-00000000000a/c0000000-0000-4000-8000-00000000000c.pdf');
 IF (SELECT count(*) FROM storage.objects) <> 1 THEN RAISE EXCEPTION 'Owner cannot read uploaded document'; END IF;
 UPDATE storage.objects SET name='changed.pdf'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Document evidence was mutable'; END IF;
 DELETE FROM storage.objects; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Document bytes can be deleted and replaced'; END IF;
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('jobpilot-documents','a0000000-0000-4000-8000-00000000000a/unregistered.pdf');
  RAISE EXCEPTION 'Unregistered document upload accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE jobpilot.documents SET status='validated'; RAISE EXCEPTION 'Browser forged validation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE jobpilot.ai_suggestions SET provider='fake'; RAISE EXCEPTION 'Browser forged AI provenance';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE jobpilot.ai_suggestions SET status='approved',reviewed_at=now(),reviewed_by=NULL;
  RAISE EXCEPTION 'Approved without reviewer';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO jobpilot.master_skills(user_id,display_name,normalized_name,slug,source,source_suggestion_id)
  VALUES(auth.uid(),'SQL','sql','sql','ai_extracted_approved','d0000000-0000-4000-8000-00000000000d');
  RAISE EXCEPTION 'Unreviewed AI fact accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE jobpilot.ai_suggestions SET status='approved',reviewed_at=now(),reviewed_by=auth.uid();
 INSERT INTO jobpilot.master_skills(user_id,display_name,normalized_name,slug,source,source_suggestion_id)
 VALUES(auth.uid(),'SQL','sql','sql','ai_extracted_approved','d0000000-0000-4000-8000-00000000000d');
END $$;
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-00000000000b"}',true);
DO $$ DECLARE n int; t text; BEGIN
 FOREACH t IN ARRAY ARRAY['documents','ai_suggestions','applications','favorites','notes','user_profiles'] LOOP
  EXECUTE format('SELECT count(*) FROM jobpilot.%I',t) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'Cross-user leak: %',t; END IF;
 END LOOP;
 IF (SELECT count(*) FROM storage.objects)<>0 THEN RAISE EXCEPTION 'Cross-user storage read'; END IF;
 IF (SELECT count(*) FROM jobpilot.jobs)<>0 THEN RAISE EXCEPTION 'Other user can see expired private history'; END IF;
 UPDATE jobpilot.applications SET status='offer'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Cross-user application update'; END IF;
 BEGIN
  INSERT INTO jobpilot.favorites(user_id,job_id) VALUES ('a0000000-0000-4000-8000-00000000000a','10000000-0000-4000-8000-000000000003');
  RAISE EXCEPTION 'Spoofed favorite owner';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('jobpilot-documents','a0000000-0000-4000-8000-00000000000a/attack.pdf');
  RAISE EXCEPTION 'Cross-user upload';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
UPDATE jobpilot.documents SET status='validated',mime_type_detected='application/pdf'
WHERE id='c0000000-0000-4000-8000-00000000000c' AND user_id='a0000000-0000-4000-8000-00000000000a';
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM jobpilot.documents WHERE status='validated') THEN RAISE EXCEPTION 'Trusted validation failed'; END IF; END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM 1 FROM jobpilot.job_matches; RAISE EXCEPTION 'Anonymous global match exposure'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM jobpilot.documents; RAISE EXCEPTION 'Anonymous document exposure'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE 'PASS: two-user workflow, private storage, immutable evidence, AI review gate, legacy quarantine, expired application history'; END $$;
ROLLBACK;
