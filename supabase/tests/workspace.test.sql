BEGIN;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-00000000000a'),('b0000000-0000-4000-8000-00000000000b');
INSERT INTO jobpilot.profiles(id) SELECT id FROM auth.users;
INSERT INTO jobpilot.professional_profiles(id,user_id,name) VALUES ('a1000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a','A'),('b1000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-00000000000b','B');
INSERT INTO jobpilot.profile_sources(user_id,title,source_url,content_sha256,extracted_text) VALUES ('a0000000-0000-4000-8000-00000000000a','Source','https://example.test',repeat('a',64),'Source text');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-00000000000a"}',true);
INSERT INTO jobpilot.account_settings(user_id,timezone,job_sort) VALUES(auth.uid(),'UTC','skills');
INSERT INTO jobpilot.cvs(id,user_id,professional_profile_id,title,snapshot) VALUES('c1000000-0000-4000-8000-000000000001',auth.uid(),'a1000000-0000-4000-8000-000000000001','CV','{}');
INSERT INTO jobpilot.master_work_experiences(user_id,company,title,period_label) VALUES(auth.uid(),'Company','Role','2021 – julio de 2023');
DO $$ BEGIN
 IF (SELECT count(*) FROM jobpilot.profile_sources)<>1 THEN RAISE EXCEPTION 'Source unavailable to owner'; END IF;
 IF (SELECT count(*) FROM jobpilot.cvs)<>1 THEN RAISE EXCEPTION 'CV unavailable to owner'; END IF;
 IF (SELECT count(*) FROM jobpilot.master_work_experiences WHERE start_date IS NULL AND period_label='2021 – julio de 2023')<>1 THEN RAISE EXCEPTION 'Date precision lost'; END IF;
 BEGIN UPDATE jobpilot.cvs SET snapshot='{"forged":true}'; RAISE EXCEPTION 'Snapshot mutable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE jobpilot.profile_sources SET extracted_text='Forged'; RAISE EXCEPTION 'Evidence mutable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO jobpilot.cvs(user_id,professional_profile_id,title,snapshot) VALUES(auth.uid(),'b1000000-0000-4000-8000-000000000001','CV','{}'); RAISE EXCEPTION 'Cross owner profile linked'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
UPDATE jobpilot.cvs SET deleted_at=now();
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-00000000000b"}',true);
DO $$ DECLARE n int; t text; BEGIN
 FOREACH t IN ARRAY ARRAY['account_settings','cvs','profile_sources'] LOOP
 EXECUTE format('SELECT count(*) FROM jobpilot.%I',t) INTO n;
 IF n<>0 THEN RAISE EXCEPTION 'Cross user read: %',t; END IF;
 END LOOP;
 UPDATE jobpilot.account_settings SET timezone='UTC'; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Cross user settings update'; END IF;
 UPDATE jobpilot.cvs SET deleted_at=NULL; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Cross user CV update'; END IF;
 BEGIN INSERT INTO jobpilot.account_settings(user_id) VALUES('a0000000-0000-4000-8000-00000000000a'); RAISE EXCEPTION 'Settings owner spoofed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['account_settings','cvs','profile_sources'] LOOP
 BEGIN EXECUTE format('SELECT 1 FROM jobpilot.%I',t); RAISE EXCEPTION 'Anonymous read: %',t; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE 'PASS: workspace settings, sources and CV isolation, immutable snapshots, date precision'; END $$;
ROLLBACK;
