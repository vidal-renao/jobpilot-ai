-- Email alert ingestion: service_role only, idempotent, strict URL validation.
begin;
do $$
declare n integer;
begin
  if exists(select 1 from pg_class where oid='jobpilot.inbound_messages'::regclass and not (relrowsecurity and relforcerowsecurity)) then
    raise exception 'inbound_messages must have forced RLS';
  end if;
  if has_function_privilege('authenticated','jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb)','execute')
     or has_function_privilege('anon','jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb)','execute') then
    raise exception 'ingest_email_jobs must not be executable by clients';
  end if;
  if has_table_privilege('authenticated','jobpilot.inbound_messages','select') then
    raise exception 'inbound_messages must not be readable by clients';
  end if;
end $$;
set local role service_role;
do $$
declare n integer;
begin
  n := jobpilot.ingest_email_jobs('test-msg-1','jobs-ch',now(),
    '[{"externalId":"1b2c3d4e-0000-4a4a-8b8b-123456789abc","title":"IT Support Engineer","company":"Muster AG","location":"Basel","workload":"80-100%","url":"https://www.jobs.ch/de/stellenangebote/detail/1b2c3d4e-0000-4a4a-8b8b-123456789abc/"}]'::jsonb);
  if n <> 1 then raise exception 'expected 1 job, got %', n; end if;
  n := jobpilot.ingest_email_jobs('test-msg-1','jobs-ch',now(),'[]'::jsonb);
  if n <> 0 then raise exception 'redelivery must be idempotent'; end if;
  if (select count(*) from jobpilot.jobs where fingerprint='email:jobs-ch:1b2c3d4e-0000-4a4a-8b8b-123456789abc' and verification_method='email_alert' and verified_url is not null) <> 1 then
    raise exception 'job not stored or not visible';
  end if;
  n := jobpilot.ingest_email_jobs('test-msg-4','indeed',now(),
    '[{"externalId":"0123456789abcdef","title":"IT Supporter","company":"Rapp AG","location":"Basel","skills":["Intune","Microsoft 365"],"summary":"Support","url":"https://ch.indeed.com/viewjob?jk=0123456789abcdef"}]'::jsonb);
  if (select key_skills from jobpilot.jobs where fingerprint='email:indeed:0123456789abcdef') <> array['Intune','Microsoft 365'] then raise exception 'skills not stored'; end if;
  begin
    perform jobpilot.ingest_email_jobs('test-msg-5','indeed',now(),'[{"externalId":"0123456789abcdee","title":"X job","skills":[1],"url":"https://ch.indeed.com/viewjob?jk=0123456789abcdee"}]'::jsonb);
    raise exception 'non-string skill accepted';
  exception when raise_exception then
    if sqlerrm = 'non-string skill accepted' then raise; end if;
  end;
  begin
    perform jobpilot.ingest_email_jobs('test-msg-2','jobs-ch',now(),'[{"externalId":"x","title":"Evil","url":"https://evil.test/jobs/1"}]'::jsonb);
    raise exception 'foreign URL accepted';
  exception when raise_exception then
    if sqlerrm = 'foreign URL accepted' then raise; end if;
  end;
  begin
    perform jobpilot.ingest_email_jobs('test-msg-3','unknown',now(),'[]'::jsonb);
    raise exception 'unknown source accepted';
  exception when raise_exception then
    if sqlerrm = 'unknown source accepted' then raise; end if;
  end;
end $$;
reset role;
select 'PASS email_ingestion: forced RLS, client denial, idempotency, URL allowlist';
rollback;
