-- Disposable replay only. Reproduce a broad re-grant without changing live data.
BEGIN;
DO $$ BEGIN
  IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN
    RAISE EXCEPTION 'Local runner required';
  END IF;
END $$;

INSERT INTO jobpilot.sectors(id,slug,name)
VALUES ('10000000-0000-4000-8000-000000000001','test','Test');
INSERT INTO jobpilot.companies(id,slug,name)
VALUES ('10000000-0000-4000-8000-000000000002','test','Test');
INSERT INTO jobpilot.jobs(id,fingerprint,company_id,sector_id,position,location,source_name,source_url,direct_job_url,status)
VALUES ('10000000-0000-4000-8000-000000000003','test','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Test','Test','Test','https://example.test','https://example.test','active');
INSERT INTO jobpilot.job_matches(job_id,match_score,match_level,recommendation,why_match,skills_score,experience_score,language_score,location_score,education_score,seniority_score,contract_score)
VALUES ('10000000-0000-4000-8000-000000000003',50,'test','Synthetic','Synthetic',50,50,50,50,50,50,50);

DO $$ DECLARE client_role text; privilege text; BEGIN
  FOREACH client_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    FOREACH privilege IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
      IF has_table_privilege(client_role,'jobpilot.job_matches',privilege) THEN
        RAISE EXCEPTION 'Unexpected % privilege for %',privilege,client_role;
      END IF;
    END LOOP;
    IF has_any_column_privilege(client_role,'jobpilot.job_matches','SELECT,INSERT,UPDATE,REFERENCES') THEN
      RAISE EXCEPTION 'Column privilege exposed for %',client_role;
    END IF;
  END LOOP;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM 1 FROM jobpilot.job_matches; RAISE EXCEPTION 'Anonymous legacy read';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF (SELECT count(*) FROM jobpilot.jobs) <> 1 THEN RAISE EXCEPTION 'Public vacancy lost'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM why_match FROM jobpilot.job_matches; RAISE EXCEPTION 'Authenticated legacy read';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- Simulate the production regression, deliberately inside this rollback fixture.
GRANT SELECT,INSERT,UPDATE,DELETE ON jobpilot.job_matches TO anon,authenticated;
CREATE POLICY legacy_regression_allow ON jobpilot.job_matches
FOR ALL TO anon,authenticated USING (true) WITH CHECK (true);
SET LOCAL ROLE anon;
DO $$ BEGIN
  IF (SELECT count(*) FROM jobpilot.job_matches) <> 0 THEN RAISE EXCEPTION 'Re-grant exposed anonymous matches'; END IF;
  IF (SELECT count(*) FROM jobpilot.jobs) <> 1 THEN RAISE EXCEPTION 'Boundary affected public jobs'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ DECLARE user_id text; affected integer; BEGIN
  FOREACH user_id IN ARRAY ARRAY['a0000000-0000-4000-8000-00000000000a','b0000000-0000-4000-8000-00000000000b'] LOOP
    PERFORM set_config('request.jwt.claims',json_build_object('sub',user_id)::text,true);
    IF (SELECT count(*) FROM jobpilot.job_matches) <> 0 THEN RAISE EXCEPTION 'Re-grant exposed user matches'; END IF;
    UPDATE jobpilot.job_matches SET why_match='Forged';
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>0 THEN RAISE EXCEPTION 'Legacy matches mutable'; END IF;
    DELETE FROM jobpilot.job_matches;
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>0 THEN RAISE EXCEPTION 'Legacy matches deletable'; END IF;
    BEGIN
      INSERT INTO jobpilot.job_matches(job_id,match_score,match_level,recommendation,why_match,skills_score,experience_score,language_score,location_score,education_score,seniority_score,contract_score)
      VALUES ('10000000-0000-4000-8000-000000000003',50,'test','Forged','Forged',50,50,50,50,50,50,50);
      RAISE EXCEPTION 'Legacy insertion accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$ BEGIN
  IF (SELECT count(*) FROM jobpilot.job_matches)<>1 THEN RAISE EXCEPTION 'Administrative audit access lost'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN RAISE NOTICE 'PASS: legacy quarantine, client grants, re-grant defense, public jobs and service audit'; END $$;
ROLLBACK;
