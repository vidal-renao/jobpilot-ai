-- hidden_jobs: each user hides jobs only for themselves; another user's private job cannot be hidden;
-- rows are invisible and undeletable for other users; anon has no access. All rolled back.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000d1'),('b0000000-0000-4000-8000-0000000000d2') ON CONFLICT DO NOTHING;

-- A shared catalogue job (owner null) and a private job of user B.
insert into jobpilot.sectors(slug,name) values('source-unspecified','Sector not specified by source') on conflict(slug) do nothing;
insert into jobpilot.companies(slug,name) values('hidden-test-co','Hidden Test Co') on conflict(slug) do nothing;
insert into jobpilot.jobs(id,fingerprint,company_id,sector_id,position,location,source_name,source_url,direct_job_url,status,last_verified,verification_method,verified_url,source_key)
select v.id, v.fp, c.id, s.id, v.pos, 'Basel', 'Test', 'https://example.com', 'https://example.com', 'active', now(), 'test', 'https://example.com/'||v.fp, 'user-link'
from (values ('c0000000-0000-4000-8000-0000000000d3'::uuid,'hidden-shared','Shared Engineer'),('c0000000-0000-4000-8000-0000000000d4'::uuid,'hidden-private-b','Private B Engineer')) v(id,fp,pos),
     jobpilot.companies c, jobpilot.sectors s where c.slug='hidden-test-co' and s.slug='source-unspecified';
update jobpilot.jobs set owner_user_id='b0000000-0000-4000-8000-0000000000d2' where id='c0000000-0000-4000-8000-0000000000d4';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000d1"}',true);
insert into jobpilot.hidden_jobs(user_id,job_id) values ('a0000000-0000-4000-8000-0000000000d1','c0000000-0000-4000-8000-0000000000d3');
do $$ begin
  -- A cannot hide B's private job (not visible to A).
  begin insert into jobpilot.hidden_jobs(user_id,job_id) values ('a0000000-0000-4000-8000-0000000000d1','c0000000-0000-4000-8000-0000000000d4'); raise exception 'hid an invisible job';
  exception when insufficient_privilege then null; end;
  -- A cannot write a row for B.
  begin insert into jobpilot.hidden_jobs(user_id,job_id) values ('b0000000-0000-4000-8000-0000000000d2','c0000000-0000-4000-8000-0000000000d3'); raise exception 'spoofed owner';
  exception when insufficient_privilege then null; end;
  -- No updates at all.
  begin update jobpilot.hidden_jobs set created_at=now(); raise exception 'update allowed';
  exception when insufficient_privilege then null; end;
end $$;

-- B sees nothing of A and cannot delete A's row.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000d2"}',true);
do $$ begin
  if exists(select 1 from jobpilot.hidden_jobs) then raise exception 'cross-tenant read'; end if;
end $$;
delete from jobpilot.hidden_jobs where job_id='c0000000-0000-4000-8000-0000000000d3';
reset role;
do $$ begin
  if (select count(*) from jobpilot.hidden_jobs where user_id='a0000000-0000-4000-8000-0000000000d1') <> 1 then raise exception 'A row missing or B deleted it'; end if;
  if has_table_privilege('anon','jobpilot.hidden_jobs','select') then raise exception 'anon can read'; end if;
  if not (select relforcerowsecurity from pg_class where oid='jobpilot.hidden_jobs'::regclass) then raise exception 'RLS not forced'; end if;
end $$;

-- A restores (deletes) the own row.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000d1"}',true);
delete from jobpilot.hidden_jobs where job_id='c0000000-0000-4000-8000-0000000000d3';
reset role;
do $$ begin
  if exists(select 1 from jobpilot.hidden_jobs where user_id='a0000000-0000-4000-8000-0000000000d1') then raise exception 'restore failed'; end if;
end $$;
select 'ALL_PASSED' as result;
rollback;
