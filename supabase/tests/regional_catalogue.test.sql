BEGIN;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM jobpilot.ingest_regional_job_batch('[]',0); RAISE EXCEPTION 'User can forge catalogue'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM jobpilot.ingest_regional_job_batch('[]',0); RAISE EXCEPTION 'Anon can forge catalogue'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$ DECLARE payload jsonb := '[{"slug":"AccorHotel:123","title":"Receptionist","company":"Accor","location":"Zürich, Switzerland","url":"https://jobs.smartrecruiters.com/AccorHotel/123-receptionist","skills":[],"summary":"Test","datePosted":"2026-10-17"}]'; BEGIN
 IF NOT jobpilot.claim_job_ingestion('smartrecruiters') THEN RAISE EXCEPTION 'Lease failed'; END IF;
 IF jobpilot.claim_job_ingestion('smartrecruiters') THEN RAISE EXCEPTION 'Duplicate lease'; END IF;
 PERFORM jobpilot.ingest_regional_job_batch(payload,0);
 PERFORM jobpilot.ingest_regional_job_batch(payload,0);
 IF (SELECT count(*) FROM jobpilot.jobs WHERE source_key='smartrecruiters' AND owner_user_id IS NULL) <> 1 THEN RAISE EXCEPTION 'Bad ownership or deduplication'; END IF;
 BEGIN
  PERFORM jobpilot.ingest_regional_job_batch('[{"title":"Forged","url":"https://evil.example"}]',0);
  RAISE EXCEPTION 'External URL accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='External URL accepted' THEN RAISE; END IF; END;
 PERFORM jobpilot.ingest_regional_job_batch(payload,1);
 IF NOT EXISTS(SELECT 1 FROM jobpilot.ingestion_state WHERE source_key='smartrecruiters' AND status='failed') THEN RAISE EXCEPTION 'Partial failure hidden'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-00000000000a"}',true);
DO $$ BEGIN IF (SELECT count(*) FROM jobpilot.jobs WHERE source_key='smartrecruiters')<>1 THEN RAISE EXCEPTION 'New user cannot discover public jobs'; END IF; END $$;
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-00000000000b"}',true);
DO $$ BEGIN IF (SELECT count(*) FROM jobpilot.jobs WHERE source_key='smartrecruiters')<>1 THEN RAISE EXCEPTION 'Second user cannot discover public jobs'; END IF; END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE 'PASS: regional catalogue service boundary, shared discovery, idempotence and partial failure'; END $$;
ROLLBACK;
