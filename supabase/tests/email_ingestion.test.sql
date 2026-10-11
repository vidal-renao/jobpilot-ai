-- Email alert ingestion: service_role only, per-owner idempotency, strict URL validation,
-- malformed items skipped, and email-derived jobs private to their owner (audit 2026-10-11).
begin;
insert into auth.users values ('a0000000-0000-4000-8000-0000000000e1'),('b0000000-0000-4000-8000-0000000000e2') on conflict do nothing;
do $$
begin
  if exists(select 1 from pg_class where oid='jobpilot.inbound_messages'::regclass and not (relrowsecurity and relforcerowsecurity)) then
    raise exception 'inbound_messages must have forced RLS';
  end if;
  if has_function_privilege('authenticated','jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb,uuid)','execute')
     or has_function_privilege('anon','jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb,uuid)','execute') then
    raise exception 'ingest_email_jobs must not be executable by clients';
  end if;
  if exists(select 1 from pg_proc where oid::regprocedure::text = 'jobpilot.ingest_email_jobs(text,text,timestamp with time zone,jsonb)') then
    raise exception 'legacy owner-less ingest signature must be dropped';
  end if;
  if has_table_privilege('authenticated','jobpilot.inbound_messages','select') then
    raise exception 'inbound_messages must not be readable by clients';
  end if;
end $$;
set local role service_role;
do $$
declare n integer; owner_a uuid := 'a0000000-0000-4000-8000-0000000000e1'; owner_b uuid := 'b0000000-0000-4000-8000-0000000000e2';
begin
  begin
    perform jobpilot.ingest_email_jobs('test-msg-0','jobs-ch',now(),'[]'::jsonb,null);
    raise exception 'owner-less ingest accepted';
  exception when raise_exception then
    if sqlerrm = 'owner-less ingest accepted' then raise; end if;
  end;
  n := jobpilot.ingest_email_jobs('test-msg-1','jobs-ch',now(),
    '[{"externalId":"1b2c3d4e-0000-4a4a-8b8b-123456789abc","title":"IT Support Engineer","company":"Muster AG","location":"Basel","workload":"80-100%","url":"https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/"}]'::jsonb, owner_a);
  if n <> 1 then raise exception 'expected 1 job, got %', n; end if;
  n := jobpilot.ingest_email_jobs('test-msg-1','jobs-ch',now(),'[]'::jsonb, owner_a);
  if n <> 0 then raise exception 'redelivery must be idempotent'; end if;
  if (select count(*) from jobpilot.jobs where fingerprint='email:'||owner_a||':jobs-ch:1b2c3d4e-0000-4a4a-8b8b-123456789abc'
      and owner_user_id=owner_a and verification_method='email_alert' and verified_url is not null) <> 1 then
    raise exception 'job not stored with owner';
  end if;
  -- The same message id for another owner is a different delivery, and the same vacancy is a separate private row.
  n := jobpilot.ingest_email_jobs('test-msg-1','jobs-ch',now(),
    '[{"externalId":"1b2c3d4e-0000-4a4a-8b8b-123456789abc","title":"IT Support Engineer","url":"https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/"}]'::jsonb, owner_b);
  if n <> 1 then raise exception 'idempotency ledger must be per owner'; end if;
  n := jobpilot.ingest_email_jobs('test-msg-4','indeed',now(),
    '[{"externalId":"0123456789abcdef","title":"IT Supporter","company":"Rapp AG","location":"Basel","skills":["Intune","Microsoft 365"],"summary":"Support","url":"https://ch.indeed.com/viewjob?jk=0123456789abcdef"}]'::jsonb, owner_a);
  if (select key_skills from jobpilot.jobs where fingerprint='email:'||owner_a||':indeed:0123456789abcdef') <> array['Intune','Microsoft 365'] then raise exception 'skills not stored'; end if;
  -- Malformed items (non-string skill, foreign URL) are skipped; valid siblings in the same alert are kept.
  n := jobpilot.ingest_email_jobs('test-msg-5','indeed',now(),
    '[{"externalId":"0123456789abcdee","title":"X job","skills":[1],"url":"https://ch.indeed.com/viewjob?jk=0123456789abcdee"},
      {"externalId":"x","title":"Evil","url":"https://evil.test/jobs/1"},
      {"externalId":"0123456789abcded","title":"Helpdesk","url":"https://ch.indeed.com/viewjob?jk=0123456789abcded"}]'::jsonb, owner_a);
  if n <> 1 then raise exception 'expected only the valid item, got %', n; end if;
  if exists(select 1 from jobpilot.jobs where external_id in ('0123456789abcdee','x')) then raise exception 'malformed item stored'; end if;
  -- now() is constant inside the test transaction, so look the run up by its counter rather than by time.
  if not exists(select 1 from jobpilot.search_runs where metadata->>'method'='email_alert' and metadata->>'skipped'='2') then
    raise exception 'skipped items not recorded';
  end if;
  begin
    perform jobpilot.ingest_email_jobs('test-msg-3','unknown',now(),'[]'::jsonb, owner_a);
    raise exception 'unknown source accepted';
  exception when raise_exception then
    if sqlerrm = 'unknown source accepted' then raise; end if;
  end;
end $$;
reset role;

-- Privacy: email jobs reveal a personal job search. Owner sees them; another user and anon do not.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000e1"}',true);
do $$ begin
  if (select count(*) from jobpilot.jobs where verification_method='email_alert') <> 3 then raise exception 'owner must see own email jobs'; end if;
  if exists(select 1 from jobpilot.jobs where owner_user_id is not null and owner_user_id <> 'a0000000-0000-4000-8000-0000000000e1') then
    raise exception 'cross-tenant email job visible';
  end if;
end $$;
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000e2"}',true);
do $$ begin
  if (select count(*) from jobpilot.jobs where verification_method='email_alert') <> 1 then raise exception 'user B must see only own email job'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  if exists(select 1 from jobpilot.jobs where owner_user_id is not null) then raise exception 'anon can read private email jobs'; end if;
end $$;
reset role;
select 'PASS email_ingestion: forced RLS, client denial, per-owner idempotency, URL allowlist, skip-invalid, owner-private jobs';
rollback;
