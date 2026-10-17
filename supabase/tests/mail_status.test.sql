-- application_mail_events: forced RLS, clients read only their own rows and cannot write;
-- ntfy topic format enforced. Disposable local fixtures only; all rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f1'),('b0000000-0000-4000-8000-0000000000f2') ON CONFLICT DO NOTHING;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
SELECT jobpilot.import_user_job('{"title":"Mail fixture","company":"Synthetic Company"}');
INSERT INTO jobpilot.account_settings(user_id) VALUES ('a0000000-0000-4000-8000-0000000000f1');
RESET ROLE;

do $$
begin
  if not exists(select 1 from pg_class where oid='jobpilot.application_mail_events'::regclass and relrowsecurity and relforcerowsecurity) then
    raise exception 'application_mail_events must have forced RLS';
  end if;
  if has_table_privilege('authenticated','jobpilot.application_mail_events','insert')
     or has_table_privilege('authenticated','jobpilot.application_mail_events','update')
     or has_table_privilege('authenticated','jobpilot.application_mail_events','delete') then
    raise exception 'clients must not write mail events';
  end if;
  if has_table_privilege('anon','jobpilot.application_mail_events','select') then raise exception 'anon must not read mail events'; end if;
end $$;
-- Service role writes one event for user A on one of A's jobs.
insert into jobpilot.application_mail_events(user_id,job_id,message_id,kind,occurred_at)
select 'a0000000-0000-4000-8000-0000000000f1', id, '<test-event@x>', 'rejected', now() from jobpilot.jobs where owner_user_id='a0000000-0000-4000-8000-0000000000f1' limit 1;
do $$ begin
  begin
    insert into jobpilot.application_mail_events(user_id,job_id,message_id,kind,occurred_at)
    select user_id, job_id, message_id, 'interview', now() from jobpilot.application_mail_events where message_id='<test-event@x>';
    raise exception 'duplicate message accepted';
  exception when unique_violation then null; end;
  begin
    update jobpilot.account_settings set ntfy_topic='short' where user_id='a0000000-0000-4000-8000-0000000000f1';
    if found then raise exception 'invalid ntfy topic accepted'; end if;
  exception when check_violation then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
do $$ begin
  if (select count(*) from jobpilot.application_mail_events where message_id='<test-event@x>') <> 1 then raise exception 'owner must read own event'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f2"}',true);
do $$ begin
  if exists(select 1 from jobpilot.application_mail_events where message_id='<test-event@x>') then raise exception 'cross-tenant leak of mail events'; end if;
end $$;
reset role;
select 'ALL_PASSED' as result;
rollback;
