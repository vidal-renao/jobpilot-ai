-- Portfolio sync: session-user RPC (no service role), RLS-scoped writes, manual translations protected.
BEGIN;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f1'),('b0000000-0000-4000-8000-0000000000f2') ON CONFLICT DO NOTHING;
SET LOCAL ROLE service_role;
INSERT INTO jobpilot.master_personal_info(user_id,full_name) VALUES ('a0000000-0000-4000-8000-0000000000f1','A');
INSERT INTO jobpilot.master_work_experiences(id,user_id,company,title,period_label) VALUES
 ('b1000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-0000000000f2','B Corp','B role','2020');
INSERT INTO jobpilot.professional_profiles(id,user_id,name) VALUES
 ('a2000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-0000000000f1','IT Systems');
RESET ROLE;

DO $$ BEGIN
  IF has_function_privilege('anon','jobpilot.apply_portfolio_sync(jsonb)','execute') THEN RAISE EXCEPTION 'anon can run the sync'; END IF;
  IF NOT has_function_privilege('authenticated','jobpilot.apply_portfolio_sync(jsonb)','execute') THEN RAISE EXCEPTION 'session user cannot run the sync'; END IF;
  IF EXISTS(SELECT 1 FROM pg_proc WHERE proname='apply_portfolio_sync' AND prosecdef) THEN RAISE EXCEPTION 'sync must be security invoker'; END IF;
  IF EXISTS(SELECT 1 FROM pg_class WHERE oid IN ('jobpilot.master_translations'::regclass,'jobpilot.portfolio_links'::regclass) AND NOT (relrowsecurity AND relforcerowsecurity)) THEN RAISE EXCEPTION 'RLS not forced'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1","role":"authenticated"}',true);
-- A manual German translation that the sync must not overwrite.
INSERT INTO jobpilot.master_translations(user_id,record_table,record_id,locale,fields) VALUES
 ('a0000000-0000-4000-8000-0000000000f1','professional_profiles','a2000000-0000-4000-8000-000000000001','de','{"target_role":"Mein Titel"}');
DO $$ DECLARE n integer; BEGIN
  n := jobpilot.apply_portfolio_sync(jsonb_build_object(
    'work', jsonb_build_array(
      jsonb_build_object('id','a1000000-0000-4000-8000-000000000001','insert',true,'write_values',true,'external_key','lutelco-2021','external_hash',repeat('a',64),
        'values',jsonb_build_object('company','Lutelco','title','Support','location','Zaragoza','period_label','2021 – 2023','achievements',jsonb_build_array('h1'))),
      -- Another tenant's row id: RLS must make this a no-op.
      jsonb_build_object('id','b1000000-0000-4000-8000-000000000001','insert',false,'write_values',true,'external_key','evil','external_hash',repeat('b',64),
        'values',jsonb_build_object('company','Hacked','title','Hacked','achievements','[]'::jsonb))),
    'languages', jsonb_build_array(jsonb_build_object('id','a3000000-0000-4000-8000-000000000001','insert',true,'write_values',true,'external_key','fr','external_hash',repeat('c',64),
        'values',jsonb_build_object('language_name','Francés','proficiency','A2'))),
    'skills', jsonb_build_array(jsonb_build_object('id','a4000000-0000-4000-8000-000000000001','values',jsonb_build_object('display_name','VLAN','normalized_name','vlan','slug','vlan','category','Redes'))),
    'profiles', jsonb_build_array(jsonb_build_object('id','a2000000-0000-4000-8000-000000000001','write_values',true,'external_key','systems','external_hash',repeat('d',64),
        'values',jsonb_build_object('target_role','Soporte IT y Sistemas','summary','Resumen'))),
    'selections', jsonb_build_array(
      jsonb_build_object('kind','work','profile_id','a2000000-0000-4000-8000-000000000001','master_id','a1000000-0000-4000-8000-000000000001','display_order',0),
      jsonb_build_object('kind','skills','profile_id','a2000000-0000-4000-8000-000000000001','master_id','a4000000-0000-4000-8000-000000000001','display_order',0)),
    'translations', jsonb_build_array(
      jsonb_build_object('record_table','master_work_experiences','record_id','a1000000-0000-4000-8000-000000000001','locale','de','fields',jsonb_build_object('title','IT-Support')),
      jsonb_build_object('record_table','professional_profiles','record_id','a2000000-0000-4000-8000-000000000001','locale','de','fields',jsonb_build_object('target_role','Portfolio-Titel'))),
    'photo_url','https://portfolio.example/Photo.jpg',
    'link', jsonb_build_object('source_url','https://portfolio.example/api/career-profile','content_hash',repeat('e',64),'report','{"added":3}'::jsonb)));
  IF (SELECT source FROM jobpilot.master_work_experiences WHERE id='a1000000-0000-4000-8000-000000000001') <> 'portfolio_sync' THEN RAISE EXCEPTION 'work not inserted with portfolio provenance'; END IF;
  IF (SELECT count(*) FROM jobpilot.master_work_experiences) <> 1 THEN RAISE EXCEPTION 'tenant B row visible or touched'; END IF;
  IF (SELECT target_role FROM jobpilot.professional_profiles WHERE id='a2000000-0000-4000-8000-000000000001') <> 'Soporte IT y Sistemas' THEN RAISE EXCEPTION 'profile not updated'; END IF;
  IF (SELECT fields->>'target_role' FROM jobpilot.master_translations WHERE record_table='professional_profiles' AND locale='de') <> 'Mein Titel' THEN RAISE EXCEPTION 'manual translation overwritten'; END IF;
  IF (SELECT fields->>'title' FROM jobpilot.master_translations WHERE record_table='master_work_experiences' AND locale='de') <> 'IT-Support' THEN RAISE EXCEPTION 'translation not stored'; END IF;
  IF (SELECT count(*) FROM jobpilot.pp_work_experiences WHERE professional_profile_id='a2000000-0000-4000-8000-000000000001' AND include) <> 1 THEN RAISE EXCEPTION 'selection missing'; END IF;
  IF (SELECT photo_url FROM jobpilot.master_personal_info) <> 'https://portfolio.example/Photo.jpg' THEN RAISE EXCEPTION 'photo not set'; END IF;
  IF (SELECT content_hash FROM jobpilot.portfolio_links) <> repeat('e',64) THEN RAISE EXCEPTION 'link not recorded'; END IF;
  -- Idempotent re-run: duplicate keys are not created, user's include=false choice survives.
  UPDATE jobpilot.pp_work_experiences SET include=false;
  PERFORM jobpilot.apply_portfolio_sync(jsonb_build_object(
    'selections', jsonb_build_array(jsonb_build_object('kind','work','profile_id','a2000000-0000-4000-8000-000000000001','master_id','a1000000-0000-4000-8000-000000000001','display_order',3)),
    'link', jsonb_build_object('source_url','https://portfolio.example/api/career-profile','content_hash',repeat('f',64),'report','{}'::jsonb)));
  IF (SELECT include FROM jobpilot.pp_work_experiences) THEN RAISE EXCEPTION 'sync re-included an excluded item'; END IF;
  IF (SELECT display_order FROM jobpilot.pp_work_experiences) <> 3 THEN RAISE EXCEPTION 'order not applied'; END IF;
  BEGIN
    INSERT INTO jobpilot.master_work_experiences(user_id,company,title,period_label,source,source_suggestion_id)
    VALUES ('a0000000-0000-4000-8000-0000000000f1','X','Y','2020','portfolio_sync','a1000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'portfolio row claimed AI provenance';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f2","role":"authenticated"}',true);
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM jobpilot.master_translations) OR EXISTS(SELECT 1 FROM jobpilot.portfolio_links) THEN RAISE EXCEPTION 'cross-tenant read'; END IF;
  IF (SELECT company FROM jobpilot.master_work_experiences WHERE id='b1000000-0000-4000-8000-000000000001') <> 'B Corp' THEN RAISE EXCEPTION 'tenant B row modified'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM 1 FROM jobpilot.portfolio_links; RAISE EXCEPTION 'anon access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SELECT 'PASS portfolio_sync: invoker RPC, tenant isolation, provenance, manual translations protected, include choice kept';
ROLLBACK;
