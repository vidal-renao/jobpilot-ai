-- job_company_address: the workplace and the employer address are stored apart on import and on
-- «Verificar encaje»; null keeps the stored value; other users cannot write them. All rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f1'),('b0000000-0000-4000-8000-0000000000f2') ON CONFLICT DO NOTHING;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
create temp table t_addr as select jobpilot.import_user_job('{"title":"IT Supporter Onsite","company":"Oniko AG","location":"Basel","companyAddress":"Tägerhardstrasse 119a, 5430 Wettingen"}'::jsonb) as job;
reset role;
grant select on t_addr to authenticated;
set local role authenticated;

do $$ begin
  begin perform jobpilot.import_user_job(jsonb_build_object('title','Too long address','companyAddress',repeat('x',301))); raise exception 'accepted an oversized address';
  exception when raise_exception then if sqlerrm <> 'Field too long' then raise; end if; end;
end $$;
-- Re-import without an address keeps the stored one.
select jobpilot.import_user_job('{"title":"IT Supporter Onsite","company":"Oniko AG","location":"Basel"}'::jsonb);
-- Enrich with skills only (old 3-argument call) keeps workplace and address.
select jobpilot.enrich_user_job((select job from t_addr), '["Hardware"]'::jsonb, 'Support vor Ort');
-- Enrich with a labelled workplace and an address updates both.
select jobpilot.enrich_user_job((select job from t_addr), '["Hardware"]'::jsonb, '', 'Basel, BS', 'Bahnhofstrasse 1, 4051 Basel');

-- Another user cannot write A's address.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f2"}',true);
do $$ begin
  begin perform jobpilot.enrich_user_job((select job from t_addr), '[]'::jsonb, '', 'Zug', 'Hackerweg 1, 6300 Zug'); raise exception 'cross-tenant address write';
  exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
end $$;
reset role;
do $$ begin
  if (select location from jobpilot.jobs where id=(select job from t_addr)) <> 'Basel, BS' then raise exception 'workplace not stored'; end if;
  if (select company_address from jobpilot.jobs where id=(select job from t_addr)) <> 'Bahnhofstrasse 1, 4051 Basel' then raise exception 'address not stored'; end if;
  if has_function_privilege('anon','jobpilot.enrich_user_job(uuid,jsonb,text,text,text,text)','execute') then raise exception 'anon can execute enrich'; end if;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jobpilot' and p.proname='enrich_user_job' and pg_get_function_identity_arguments(p.oid)='p_job uuid, p_skills jsonb, p_summary text') then raise exception 'old enrich overload still exists'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
