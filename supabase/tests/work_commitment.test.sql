-- work_commitment: users set their own commitment flags; the daily language must be one of their
-- own languages. Disposable local fixtures only; all rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000c1'),('b0000000-0000-4000-8000-0000000000c2') ON CONFLICT DO NOTHING;
insert into jobpilot.profiles(id) values ('a0000000-0000-4000-8000-0000000000c1'),('b0000000-0000-4000-8000-0000000000c2') on conflict do nothing;
insert into jobpilot.master_languages(id,user_id,language_name,proficiency) values
  ('a1000000-0000-4000-8000-0000000000c1','a0000000-0000-4000-8000-0000000000c1','Deutsch','B2'),
  ('b1000000-0000-4000-8000-0000000000c2','b0000000-0000-4000-8000-0000000000c2','English','C1');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000c1"}',true);
insert into jobpilot.master_personal_info(user_id, full_name, seeks_permanent, open_to_on_call, daily_language_id)
values ('a0000000-0000-4000-8000-0000000000c1','User A', true, true, 'a1000000-0000-4000-8000-0000000000c1');
do $$ begin
  -- Another user's language is refused.
  begin
    update jobpilot.master_personal_info set daily_language_id='b1000000-0000-4000-8000-0000000000c2' where user_id='a0000000-0000-4000-8000-0000000000c1';
    raise exception 'accepted a foreign language';
  exception when raise_exception then if sqlerrm <> 'Invalid daily language' then raise; end if; end;
end $$;
-- B cannot see A's commitment.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000c2"}',true);
do $$ begin
  if exists(select 1 from jobpilot.master_personal_info where user_id='a0000000-0000-4000-8000-0000000000c1') then raise exception 'cross-tenant read'; end if;
end $$;
reset role;
do $$ begin
  if not (select seeks_permanent and open_to_on_call and not open_to_travel from jobpilot.master_personal_info where user_id='a0000000-0000-4000-8000-0000000000c1') then raise exception 'flags not stored'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
