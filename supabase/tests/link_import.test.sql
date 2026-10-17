-- import_user_job: owner always derived from auth.uid(), anon denied, input validated,
-- same link idempotent, manual entries allowed, rows private to their owner.
begin;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-0000000000f1'),('b0000000-0000-4000-8000-0000000000f2') ON CONFLICT DO NOTHING;

-- Disposable local fixtures only; every write is rolled back.
do $$
begin
  if has_function_privilege('anon','jobpilot.import_user_job(jsonb)','execute') then raise exception 'anon must not import jobs'; end if;
  if not has_function_privilege('authenticated','jobpilot.import_user_job(jsonb)','execute') then raise exception 'authenticated must import jobs'; end if;
  if has_table_privilege('authenticated','jobpilot.jobs','insert') then raise exception 'clients must not insert jobs directly'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-0000000000f1"}',true);
do $$
declare j1 uuid; j2 uuid; j3 uuid; owner_a uuid := 'a0000000-0000-4000-8000-0000000000f1';
begin
  j1 := jobpilot.import_user_job('{"url":"https://www.example.ch/jobs/42/","title":"System Engineer Digital Workplace","company":"Egli Test AG","location":"Rossrüti","skills":["Microsoft 365","Intune"],"datePosted":"2026-10-02"}');
  -- Same link (trailing slash / fragment differ) updates the same row.
  j2 := jobpilot.import_user_job('{"url":"https://www.example.ch/jobs/42#apply","title":"System Engineer Digital Workplace (100%)","company":"Egli Test AG"}');
  if j1 <> j2 then raise exception 'same link must be idempotent'; end if;
  if (select position from jobpilot.jobs where id=j1) <> 'System Engineer Digital Workplace (100%)' then raise exception 'update not applied'; end if;
  if (select owner_user_id from jobpilot.jobs where id=j1) <> owner_a then raise exception 'owner must be the caller'; end if;
  if (select verification_method from jobpilot.jobs where id=j1) <> 'user_link' then raise exception 'method must be user_link'; end if;
  -- Manual entry without link.
  j3 := jobpilot.import_user_job('{"title":"IT Support","company":"Callista Test AG","location":"Zürich"}');
  if (select verified_url from jobpilot.jobs where id=j3) is not null or (select verification_method from jobpilot.jobs where id=j3) <> 'user_manual' then
    raise exception 'manual entry must have no verified url';
  end if;
  -- Owner cannot be spoofed through the payload.
  perform jobpilot.import_user_job('{"title":"Spoof","owner_user_id":"b0000000-0000-4000-8000-0000000000f2","url":"https://www.example.ch/spoof"}');
  if exists(select 1 from jobpilot.jobs where position='Spoof' and owner_user_id <> owner_a) then raise exception 'owner spoofed'; end if;
  -- Validation.
  begin perform jobpilot.import_user_job('{"title":"X","url":"https://www.example.ch/x"}'); raise exception 'short title accepted';
  exception when raise_exception then if sqlerrm = 'short title accepted' then raise; end if; end;
  begin perform jobpilot.import_user_job('{"title":"Valid title","url":"http://insecure.example.ch/x"}'); raise exception 'http accepted';
  exception when raise_exception then if sqlerrm = 'http accepted' then raise; end if; end;
  begin perform jobpilot.import_user_job('{"title":"Valid title","skills":[1]}'); raise exception 'bad skills accepted';
  exception when raise_exception then if sqlerrm = 'bad skills accepted' then raise; end if; end;
end $$;

-- Another user sees none of A's private jobs.
select set_config('request.jwt.claims','{"sub":"b0000000-0000-4000-8000-0000000000f2"}',true);
do $$
begin
  if exists(select 1 from jobpilot.jobs where company_id in (select id from jobpilot.companies where name in ('Egli Test AG','Callista Test AG'))) then
    raise exception 'cross-tenant leak of user-added jobs';
  end if;
end $$;

-- Anonymous callers are refused.
reset role;
set local role anon;
do $$
begin
  perform jobpilot.import_user_job('{"title":"Anon job"}');
  raise exception 'anon import accepted';
exception when insufficient_privilege then null;
end $$;
reset role;
select 'ALL_PASSED' as result;
rollback;
