-- Application packages: owner-only, only for visible jobs and owned CVs/profiles, decided_at consistency.
BEGIN;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000c1'),('b0000000-0000-4000-8000-0000000000c2') ON CONFLICT DO NOTHING;
SET LOCAL ROLE service_role;
DO $$ DECLARE company uuid; sector uuid; BEGIN
  INSERT INTO jobpilot.companies(slug,name) VALUES ('pkg-test-co','Pkg Test AG') RETURNING id INTO company;
  INSERT INTO jobpilot.sectors(slug,name) VALUES ('pkg-test-sector','Test') ON CONFLICT(slug) DO NOTHING;
  SELECT id INTO sector FROM jobpilot.sectors WHERE slug='pkg-test-sector';
  -- One public catalogue job and one private email job owned by B.
  INSERT INTO jobpilot.jobs(id,fingerprint,external_id,company_id,sector_id,position,location,key_skills,source_name,source_url,direct_job_url,status,last_verified,verification_method,verified_url,source_key,owner_user_id)
  VALUES ('c1000000-0000-4000-8000-000000000001','pkg:public','p1',company,sector,'ICT Supporter (m/w/d)','Basel','{}','Test','https://example.com','https://example.com/1','active',now(),'test','https://example.com/1','test',null),
         ('c1000000-0000-4000-8000-000000000002','pkg:private-b','p2',company,sector,'Private B job','Basel','{}','Test','https://example.com','https://example.com/2','active',now(),'email_alert','https://example.com/2','jobs-ch','b0000000-0000-4000-8000-0000000000c2');
END $$;
INSERT INTO jobpilot.professional_profiles(id,user_id,name) VALUES
 ('c2000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-0000000000c1','A profile'),
 ('c2000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-0000000000c2','B profile');
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000c2","role":"authenticated"}',true);
INSERT INTO jobpilot.cvs(id,user_id,professional_profile_id,title,template_id,snapshot) VALUES
 ('c3000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-0000000000c2','c2000000-0000-4000-8000-000000000002','B cv','application-v2','{"version":2}');
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000c1","role":"authenticated"}',true);
INSERT INTO jobpilot.cvs(id,user_id,professional_profile_id,title,template_id,snapshot) VALUES
 ('c3000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-0000000000c1','c2000000-0000-4000-8000-000000000001','A cv','application-v2','{"version":2}');
DO $$ BEGIN
  INSERT INTO jobpilot.application_packages(id,user_id,job_id,professional_profile_id,cv_id,locale,detected_locale,letter,gaps)
  VALUES ('c4000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-0000000000c1','c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','de','de','{"subject":"x"}','[]');
  BEGIN
    INSERT INTO jobpilot.application_packages(user_id,job_id,professional_profile_id,cv_id,locale,letter)
    VALUES ('a0000000-0000-4000-8000-0000000000c1','c1000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','de','{}');
    RAISE EXCEPTION 'package for an invisible private job accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE jobpilot.application_packages SET cv_id='c3000000-0000-4000-8000-000000000002' WHERE id='c4000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'foreign CV attached';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE jobpilot.application_packages SET status='sent' WHERE id='c4000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'sent without decided_at';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE jobpilot.application_packages SET contact='{"gender":"f","name":"Anna Muster","source":"user"}' WHERE id='c4000000-0000-4000-8000-000000000001';
  BEGIN
    UPDATE jobpilot.application_packages SET contact='"Frau Muster"' WHERE id='c4000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'non-object contact accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE jobpilot.application_packages SET detected_locale='it' WHERE id='c4000000-0000-4000-8000-000000000001';
  INSERT INTO jobpilot.master_languages(user_id,language_name,proficiency) VALUES ('a0000000-0000-4000-8000-0000000000c1','Italiano','passive');
  BEGIN
    INSERT INTO jobpilot.master_languages(user_id,language_name,proficiency) VALUES ('a0000000-0000-4000-8000-0000000000c1','Klingon','fluent');
    RAISE EXCEPTION 'invalid proficiency accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE jobpilot.application_packages SET status='sent', decided_at=now() WHERE id='c4000000-0000-4000-8000-000000000001';
  BEGIN
    INSERT INTO jobpilot.application_packages(user_id,job_id,professional_profile_id,cv_id,locale,letter)
    VALUES ('a0000000-0000-4000-8000-0000000000c1','c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','de','{}');
    RAISE EXCEPTION 'second package for the same job';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000c2","role":"authenticated"}',true);
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM jobpilot.application_packages) THEN RAISE EXCEPTION 'cross-tenant package visible'; END IF;
  UPDATE jobpilot.application_packages SET locale='en';
  DELETE FROM jobpilot.application_packages;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT locale FROM jobpilot.application_packages WHERE id='c4000000-0000-4000-8000-000000000001') <> 'de' THEN RAISE EXCEPTION 'cross-tenant write'; END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM 1 FROM jobpilot.application_packages; RAISE EXCEPTION 'anon access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SELECT 'PASS application_packages: owner-only, visible jobs only, owned CV/profile, one per job, decision consistency, contact shape, passive languages';
ROLLBACK;
