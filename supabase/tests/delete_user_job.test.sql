-- delete_user_job: owner deletes own private job; cannot delete others' or shared jobs, nor jobs
-- with a sent application. Disposable local fixtures only; all rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f1'),('b0000000-0000-4000-8000-0000000000f2') ON CONFLICT DO NOTHING;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
-- Two private jobs for A through the regular import RPC.
create temp table t_jobs as select
  jobpilot.import_user_job('{"title":"Test Delete A","company":"Test Co"}'::jsonb) as keep_free,
  jobpilot.import_user_job('{"title":"Test Delete B","company":"Test Co"}'::jsonb) as with_app;
reset role;
insert into jobpilot.applications(user_id,job_id,status) select 'a0000000-0000-4000-8000-0000000000f1', with_app, 'applied' from t_jobs;
grant select on t_jobs to authenticated;
set local role authenticated;
do $$
declare shared uuid;
begin
  begin perform jobpilot.delete_user_job((select with_app from t_jobs)); raise exception 'deleted a job with a sent application';
  exception when raise_exception then if sqlerrm <> 'Job has a sent application' then raise; end if; end;
  select id into shared from jobpilot.jobs where owner_user_id is null and status='active' limit 1;
  if shared is not null then
    begin perform jobpilot.delete_user_job(shared); raise exception 'deleted a shared job';
    exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
  end if;
end $$;
-- Another user cannot delete A's job.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f2"}',true);
do $$ begin
  begin perform jobpilot.delete_user_job((select keep_free from t_jobs)); raise exception 'cross-tenant delete';
  exception when raise_exception then if sqlerrm <> 'Job not found' then raise; end if; end;
end $$;
-- Owner deletes the free job.
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
select jobpilot.delete_user_job((select keep_free from t_jobs));
reset role;
do $$ begin
  if exists(select 1 from jobpilot.jobs where id=(select keep_free from t_jobs)) then raise exception 'owner delete failed'; end if;
  if not exists(select 1 from jobpilot.jobs where id=(select with_app from t_jobs)) then raise exception 'job with application was removed'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
