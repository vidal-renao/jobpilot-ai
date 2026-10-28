-- enrich_user_job: the owner completes their own private job with pasted-posting skills/summary;
-- other users and shared catalogue jobs are refused; input is bounded. All rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000e1'),('b0000000-0000-4000-8000-0000000000e2') ON CONFLICT DO NOTHING;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000e1"}',true);
create temp table t_enrich as select jobpilot.import_user_job('{"title":"Test Enrich IT Support","company":"Test Co"}'::jsonb) as job;
reset role;
grant select on t_enrich to authenticated;
set local role authenticated;

-- Owner enriches the job.
select jobpilot.enrich_user_job((select job from t_enrich), '["Microsoft 365","ITIL","Active Directory"]'::jsonb, 'Support für Microsoft 365');
do $$
declare shared uuid;
begin
  -- Invalid input is refused.
  begin perform jobpilot.enrich_user_job((select job from t_enrich), '"ITIL"'::jsonb, ''); raise exception 'accepted non-array skills';
  exception when raise_exception then if sqlerrm <> 'Invalid skills' then raise; end if; end;
  begin perform jobpilot.enrich_user_job((select job from t_enrich), '[]'::jsonb, repeat('x',2001)); raise exception 'accepted an oversized summary';
  exception when raise_exception then if sqlerrm <> 'Field too long' then raise; end if; end;
  -- Shared catalogue rows are never editable by a user.
  select id into shared from jobpilot.jobs where owner_user_id is null and status='active' limit 1;
  if shared is not null then
    begin perform jobpilot.enrich_user_job(shared, '["Linux"]'::jsonb, ''); raise exception 'enriched a shared job';
    exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
  end if;
end $$;
-- Another user cannot touch A's job.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000e2"}',true);
do $$ begin
  begin perform jobpilot.enrich_user_job((select job from t_enrich), '["Linux"]'::jsonb, 'x'); raise exception 'cross-tenant enrich';
  exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
end $$;
reset role;
do $$ begin
  if (select key_skills from jobpilot.jobs where id=(select job from t_enrich)) <> array['Microsoft 365','ITIL','Active Directory'] then raise exception 'owner enrich not stored'; end if;
  if (select description_summary from jobpilot.jobs where id=(select job from t_enrich)) <> 'Support für Microsoft 365' then raise exception 'summary not stored'; end if;
  if has_function_privilege('anon','jobpilot.enrich_user_job(uuid,jsonb,text,text,text,text)','execute') then raise exception 'anon can execute'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
