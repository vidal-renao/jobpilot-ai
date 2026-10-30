begin;
do $$ begin if current_setting('application_name')<>'jobpilot-local-reconciliation' then raise exception 'Local runner required'; end if; end $$;
insert into auth.users values('a0000000-0000-4000-8000-000000000089'),('b0000000-0000-4000-8000-000000000090') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000089"}',true);
select jobpilot.import_user_job('{"title":"Synthetic Original Role","company":"Synthetic Original Employer"}');
select jobpilot.import_user_job('{"title":"Synthetic Correct Role","company":"Synthetic Correct Employer"}');
insert into jobpilot.applications(user_id,job_id,status)
select 'a0000000-0000-4000-8000-000000000089',id,'preparing' from jobpilot.jobs where owner_user_id='a0000000-0000-4000-8000-000000000089';
reset role;
insert into jobpilot.application_mail_events(user_id,job_id,message_id,kind,occurred_at)
select 'a0000000-0000-4000-8000-000000000089',id,'<synthetic-review@test>','received',now() from jobpilot.jobs
where owner_user_id='a0000000-0000-4000-8000-000000000089' and position='Synthetic Original Role';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000089"}',true);
do $$
declare event_id uuid; target_job uuid;
begin
 select id into event_id from jobpilot.application_mail_events where message_id='<synthetic-review@test>';
 select id into target_job from jobpilot.jobs where position='Synthetic Correct Role' and owner_user_id=auth.uid();
 perform jobpilot.review_application_mail_event(event_id,target_job,'interview');
 if not exists(select 1 from jobpilot.application_mail_events where id=event_id and job_id=target_job and kind='interview' and reviewed_at is not null) then raise exception 'Review not stored'; end if;
 if exists(select 1 from jobpilot.applications where user_id=auth.uid() and status<>'preparing') then raise exception 'Review silently changed application state'; end if;
 perform set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000090"}',true);
 begin perform jobpilot.review_application_mail_event(event_id,target_job,'rejected'); raise exception 'Cross-owner review allowed';
 exception when raise_exception then if sqlerrm='Cross-owner review allowed' then raise; end if; end;
end $$;
reset role;
set local role anon;
do $$ begin begin perform jobpilot.review_application_mail_event(null,null,'received'); raise exception 'Anonymous review allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'PASS manual reply review: owner correction, cross-owner denial, anonymous denial, explicit status control';
rollback;
