-- enrich_user_job workload: stored when given, kept when null, length-checked, owner only. All rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f3'),('b0000000-0000-4000-8000-0000000000f4') ON CONFLICT DO NOTHING;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f3"}',true);
create temp table t_wl as select jobpilot.import_user_job('{"title":"OT Engineer","company":"Bell Food Group AG","location":"Basel, BS"}'::jsonb) as job;
reset role;
grant select on t_wl to authenticated;
set local role authenticated;

-- Old 5-argument call keeps working and leaves the workload empty.
select jobpilot.enrich_user_job((select job from t_wl), '["VLAN"]'::jsonb, 'OT-Netzwerke', null, null);
-- The pasted posting states the workload.
select jobpilot.enrich_user_job((select job from t_wl), '["VLAN"]'::jsonb, '', null, null, '80-100%');
-- A later call without workload keeps it.
select jobpilot.enrich_user_job((select job from t_wl), '["VLAN","Firewall"]'::jsonb, '');
do $$ begin
  begin perform jobpilot.enrich_user_job((select job from t_wl), '[]'::jsonb, '', null, null, repeat('9',51)); raise exception 'accepted an oversized workload';
  exception when raise_exception then if sqlerrm <> 'Field too long' then raise; end if; end;
end $$;

-- Another user cannot write A's workload.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f4"}',true);
do $$ begin
  begin perform jobpilot.enrich_user_job((select job from t_wl), '[]'::jsonb, '', null, null, '10%'); raise exception 'cross-tenant workload write';
  exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
end $$;
reset role;
do $$ begin
  if (select workload from jobpilot.jobs where id=(select job from t_wl)) is distinct from '80-100%' then raise exception 'workload not stored or not kept'; end if;
  if has_function_privilege('anon','jobpilot.enrich_user_job(uuid,jsonb,text,text,text,text)','execute') then raise exception 'anon can execute enrich'; end if;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='jobpilot' and p.proname='enrich_user_job' and pg_get_function_identity_arguments(p.oid)<>'p_job uuid, p_skills jsonb, p_summary text, p_location text, p_address text, p_workload text') then raise exception 'old enrich overload still exists'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
