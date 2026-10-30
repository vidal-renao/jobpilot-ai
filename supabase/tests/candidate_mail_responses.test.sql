begin;
do $$ begin if current_setting('application_name')<>'jobpilot-local-reconciliation' then raise exception 'Local runner required'; end if; end $$;
insert into auth.users values('a0000000-0000-4000-8000-000000000081'),('b0000000-0000-4000-8000-000000000082') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000081"}',true);
select jobpilot.import_user_job('{"title":"Synthetic Support Engineer","company":"Synthetic Employer"}');
insert into jobpilot.account_settings(user_id,mail_content_enabled) values('a0000000-0000-4000-8000-000000000081',false);
insert into jobpilot.applications(user_id,job_id,status)
select 'a0000000-0000-4000-8000-000000000081',id,'applied' from jobpilot.jobs where owner_user_id='a0000000-0000-4000-8000-000000000081';
reset role;
insert into jobpilot.mail_connections(user_id,account_email,refresh_token_enc)
values('a0000000-0000-4000-8000-000000000081','synthetic@hotmail.com','v1.synthetic-not-a-real-token');
set local role service_role;
do $$
declare job uuid; owner_id uuid:='a0000000-0000-4000-8000-000000000081'; first_result boolean;
begin
 select job_id into job from jobpilot.applications where user_id=owner_id;
 first_result:=jobpilot.record_application_mail_event(owner_id,job,'<synthetic-ack@test>','received',now()-interval '2 days','synthetic@hotmail.com','hr@synthetic.test','Application received','Private synthetic text','https://outlook.live.com/mail/id/synthetic');
 if not first_result then raise exception 'First event not recorded'; end if;
 if exists(select 1 from jobpilot.application_mail_events where user_id=owner_id and body_text is not null) then raise exception 'Content copied without opt-in'; end if;
 if jobpilot.record_application_mail_event(owner_id,job,'<synthetic-ack@test>','received',now()-interval '2 days','synthetic@hotmail.com','hr@synthetic.test','Application received','Private synthetic text',null) then raise exception 'Duplicate counted'; end if;
 if (select count(*) from jobpilot.application_mail_events where user_id=owner_id)<>1 then raise exception 'Duplicate event'; end if;
 begin
  perform jobpilot.record_application_mail_event('b0000000-0000-4000-8000-000000000082',job,'<cross-owner@test>','rejected',now(),'synthetic@hotmail.com','hr@synthetic.test','No','Body',null);
  raise exception 'Cross-owner write accepted';
 exception when raise_exception then if sqlerrm='Cross-owner write accepted' then raise; end if; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000081"}',true);
update jobpilot.account_settings set mail_content_enabled=true;
reset role;
set local role service_role;
do $$
declare job uuid; owner_id uuid:='a0000000-0000-4000-8000-000000000081';
begin
 select job_id into job from jobpilot.applications where user_id=owner_id;
 perform jobpilot.record_application_mail_event(owner_id,job,'<synthetic-ack@test>','received',now()-interval '2 days','synthetic@hotmail.com','hr@synthetic.test','Application received','Private synthetic text','https://outlook.live.com/mail/id/synthetic');
 if (select body_text from jobpilot.application_mail_events where user_id=owner_id and message_id='<synthetic-ack@test>')<>'Private synthetic text' then raise exception 'Legacy event not enriched'; end if;
 perform jobpilot.record_application_mail_event(owner_id,job,'<synthetic-interview@test>','interview',now(),'synthetic@hotmail.com','hr@synthetic.test','Interview invitation','Friday at ten',null);
 perform jobpilot.record_application_mail_event(owner_id,job,'<synthetic-old-rejection@test>','rejected',now()-interval '1 day','synthetic@hotmail.com','hr@synthetic.test','Older application','Older response',null);
 if (select status from jobpilot.applications where user_id=owner_id and job_id=job)<>'interview' then raise exception 'Older rejection overrode current interview'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000081"}',true);
do $$ begin if (select count(*) from jobpilot.application_mail_events)<>3 then raise exception 'Owner cannot read events'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000082"}',true);
do $$ begin
 if exists(select 1 from jobpilot.application_mail_events) then raise exception 'Cross-owner read'; end if;
 begin perform jobpilot.record_application_mail_event(null,null,null,null,null,null,null,null,null,null); raise exception 'Client RPC allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin begin perform 1 from jobpilot.application_mail_events; raise exception 'Anonymous read allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-000000000081"}',true);
do $$
declare draft_job uuid;
begin
 select jobpilot.import_user_job('{"title":"Synthetic uncorrected role","company":"Synthetic Draft Employer"}') into draft_job;
 perform jobpilot.correct_user_job_identity(draft_job,'Synthetic Support Engineer','Synthetic Correct Employer');
 if (select position from jobpilot.jobs where id=draft_job)<>'Synthetic Support Engineer' then raise exception 'Correction did not persist'; end if;
 perform set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-000000000082"}',true);
 begin perform jobpilot.correct_user_job_identity(draft_job,'Cross owner','Other company'); raise exception 'Cross-owner correction accepted';
 exception when raise_exception then if sqlerrm='Cross-owner correction accepted' then raise; end if; end;
end $$;
reset role;
select 'PASS candidate responses: opt-in, idempotence, legacy enrichment, ordering, owner isolation, RPC denial';
rollback;
