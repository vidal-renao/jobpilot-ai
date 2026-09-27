-- Public job catalogue: only the server-side ingestion worker can write verification evidence.
alter table jobpilot.jobs add column verification_method text;
alter table jobpilot.jobs add column verified_url text;
alter table jobpilot.jobs add column source_key text;
create index jobs_verified_catalogue_idx on jobpilot.jobs(source_key,status,last_verified);

create table jobpilot.ingestion_state (
  source_key text primary key,
  started_at timestamptz,
  completed_at timestamptz,
  status text not null default 'idle' check(status in ('idle','running','success','failed')),
  job_count integer not null default 0,
  error_code text
);
alter table jobpilot.ingestion_state enable row level security;
alter table jobpilot.ingestion_state force row level security;
grant select on jobpilot.ingestion_state to authenticated;
grant all on jobpilot.ingestion_state to service_role;
create policy read_ingestion_health on jobpilot.ingestion_state for select to authenticated using(true);

create function jobpilot.claim_job_ingestion(p_source text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  if p_source <> 'greenhouse' then raise exception 'Unsupported source'; end if;
  insert into jobpilot.ingestion_state(source_key,status,started_at) values(p_source,'running',now())
  on conflict(source_key) do update set status='running',started_at=now(),error_code=null
  where jobpilot.ingestion_state.started_at < now()-interval '4 hours';
  return found;
end; $$;
revoke all on function jobpilot.claim_job_ingestion(text) from public,anon,authenticated;
grant execute on function jobpilot.claim_job_ingestion(text) to service_role;

-- One transaction per fetched source; an invalid batch rolls back without replacing prior evidence.
create function jobpilot.ingest_job_batch(p_jobs jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare item jsonb; company uuid; sector uuid; total integer:=0;
begin
  if jsonb_typeof(p_jobs) <> 'array' or jsonb_array_length(p_jobs)>1500 then raise exception 'Invalid batch'; end if;
  insert into jobpilot.sectors(slug,name) values('source-unspecified','Sector not specified by source') on conflict(slug) do nothing;
  select id into sector from jobpilot.sectors where slug='source-unspecified';
  for item in select value from jsonb_array_elements(p_jobs) loop
    if item->>'url' !~ '^https://job-boards[.]greenhouse[.]io/(canonical|grafanalabs|gitlab)/jobs/[0-9]+$' or length(item->>'title')<2 then raise exception 'Invalid job URL or title'; end if;
    insert into jobpilot.companies(slug,name) values('greenhouse-'||md5(lower(item->>'company')),item->>'company')
    on conflict(slug) do update set name=excluded.name returning id into company;
    insert into jobpilot.jobs(fingerprint,external_id,company_id,sector_id,position,location,work_model,contract_type,key_skills,date_posted,source_name,source_url,direct_job_url,description_summary,status,last_verified,verification_method,verified_url,source_key)
    values('greenhouse:'||md5(item->>'url'),item->>'slug',company,sector,item->>'title',item->>'location',item->>'workModel',item->>'contractType',
      array(select jsonb_array_elements_text(item->'skills')),null,'Greenhouse · Canonical, Grafana Labs, GitLab','https://boards-api.greenhouse.io',item->>'url',item->>'summary','active',now(),'employer_feed_and_http_title',item->>'url','greenhouse')
    on conflict(fingerprint) do update set position=excluded.position,location=excluded.location,work_model=excluded.work_model,contract_type=excluded.contract_type,key_skills=excluded.key_skills,
      description_summary=excluded.description_summary,status='active',last_verified=now(),verification_method='employer_feed_and_http_title',verified_url=excluded.verified_url,updated_at=now();
    total:=total+1;
  end loop;
  -- Absence from a paginated snapshot is not proof of closure. Stale entries become unverified.
  update jobpilot.jobs set status='unverified' where source_key='greenhouse' and last_verified<now()-interval '48 hours';
  insert into jobpilot.source_registry(slug,name,ingestion_mode,status,homepage_url,last_ingested_at,notes)
    values('greenhouse','Greenhouse · Canonical, Grafana Labs, GitLab','connector','active','https://www.greenhouse.com',now(),'Public API. Source listing verified; employer availability may change.')
    on conflict(slug) do update set last_ingested_at=now(),status='active';
  update jobpilot.ingestion_state set status='success',completed_at=now(),job_count=total,error_code=null where source_key='greenhouse';
  insert into jobpilot.search_runs(started_at,completed_at,jobs_discovered,jobs_validated,jobs_active,metadata)
    select started_at,now(),total,total,total,jsonb_build_object('source','greenhouse','method','employer_feed_and_http_title','automated',true) from jobpilot.ingestion_state where source_key='greenhouse';
  return total;
end; $$;
revoke all on function jobpilot.ingest_job_batch(jsonb) from public,anon,authenticated;
grant execute on function jobpilot.ingest_job_batch(jsonb) to service_role;
-- Explicit scoped grants; no access changes outside the jobpilot schema.
grant select,insert,update on jobpilot.jobs,jobpilot.companies,jobpilot.sectors,jobpilot.source_registry,jobpilot.search_runs to service_role;

-- Atomic creation and initial references. A failure cannot clear the previous default.
create function jobpilot.create_professional_profile(p_name text,p_role text,p_industry text,p_summary text,p_default boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid:=auth.uid(); created jobpilot.professional_profiles;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if p_name is null or length(trim(p_name)) not between 1 and 200 then raise exception 'Invalid profile name'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
  if p_default then update jobpilot.professional_profiles set is_default=false where user_id=owner_id; end if;
  insert into jobpilot.professional_profiles(user_id,name,target_role,target_industry,summary,is_default)
  values(owner_id,trim(p_name),p_role,p_industry,p_summary,p_default) returning * into created;
  insert into jobpilot.pp_skills(professional_profile_id,master_skill_id,include)
    select created.id,id,true from jobpilot.master_skills where user_id=owner_id and deleted_at is null;
  return to_jsonb(created);
end; $$;
revoke all on function jobpilot.create_professional_profile(text,text,text,text,boolean) from public,anon;
grant execute on function jobpilot.create_professional_profile(text,text,text,text,boolean) to authenticated;

create function jobpilot.update_professional_profile(p_id uuid,p_name text,p_role text,p_industry text,p_summary text,p_default boolean) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare owner_id uuid:=auth.uid(); updated jobpilot.professional_profiles;
begin
 if owner_id is null then raise exception 'Authentication required'; end if;
 if p_name is null or length(trim(p_name)) not between 1 and 200 then raise exception 'Invalid profile name'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 if not exists(select 1 from jobpilot.professional_profiles where id=p_id and user_id=owner_id and deleted_at is null) then raise exception 'Profile not found'; end if;
 if p_default then update jobpilot.professional_profiles set is_default=false where user_id=owner_id and id<>p_id; end if;
 update jobpilot.professional_profiles set name=trim(p_name),target_role=p_role,target_industry=p_industry,summary=p_summary,is_default=p_default where id=p_id and user_id=owner_id returning * into updated;
 return to_jsonb(updated);
end; $$;
revoke all on function jobpilot.update_professional_profile(uuid,text,text,text,text,boolean) from public,anon;
grant execute on function jobpilot.update_professional_profile(uuid,text,text,text,text,boolean) to authenticated;
