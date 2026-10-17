-- JobPilot-only public catalogue expansion; no Auth or RLS changes.
create or replace function jobpilot.claim_job_ingestion(p_source text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  if p_source not in ('greenhouse','smartrecruiters') then raise exception 'Unsupported source'; end if;
  insert into jobpilot.ingestion_state(source_key,status,started_at) values(p_source,'running',now())
  on conflict(source_key) do update set status='running',started_at=now(),error_code=null
  where jobpilot.ingestion_state.started_at < now()-interval '4 hours';
  return found;
end; $$;
revoke all on function jobpilot.claim_job_ingestion(text) from public,anon,authenticated;
grant execute on function jobpilot.claim_job_ingestion(text) to service_role;

create function jobpilot.ingest_regional_job_batch(p_jobs jsonb,p_failed integer default 0) returns integer
language plpgsql security invoker set search_path='' as $$
declare item jsonb; company uuid; sector uuid; total integer:=0;
begin
  if p_jobs is null or jsonb_typeof(p_jobs) <> 'array' or p_failed is null or p_failed < 0 or jsonb_array_length(p_jobs)>1500 then raise exception 'Invalid batch'; end if;
  insert into jobpilot.sectors(slug,name) values('source-unspecified','Sector not specified by source') on conflict(slug) do nothing;
  select id into sector from jobpilot.sectors where slug='source-unspecified';
  for item in select value from jsonb_array_elements(p_jobs) loop
    if item->>'url' is null or item->>'title' is null or item->>'company' is null or item->>'location' is null or item->>'url' !~ '^https://jobs[.]smartrecruiters[.]com/(SGS|AccorHotel|LiechtensteinischeLandesverwaltung)/[0-9]+(-[^/?#]+)?$' or length(item->>'title')<2 then raise exception 'Invalid job URL or title'; end if;
    insert into jobpilot.companies(slug,name) values('smartrecruiters-'||md5(lower(item->>'company')),item->>'company')
    on conflict(slug) do update set name=excluded.name returning id into company;
    insert into jobpilot.jobs(fingerprint,external_id,company_id,sector_id,position,location,work_model,contract_type,key_skills,date_posted,source_name,source_url,direct_job_url,description_summary,status,last_verified,verification_method,verified_url,source_key)
    values('smartrecruiters:'||md5(item->>'url'),item->>'slug',company,sector,item->>'title',item->>'location',item->>'workModel',item->>'contractType',
      array(select jsonb_array_elements_text(item->'skills')),nullif(item->>'datePosted','')::date,'SmartRecruiters · Suiza y Liechtenstein','https://api.smartrecruiters.com',item->>'url',item->>'summary','active',now(),'employer_feed_and_http_title',item->>'url','smartrecruiters')
    on conflict(fingerprint) do update set position=excluded.position,location=excluded.location,work_model=excluded.work_model,contract_type=excluded.contract_type,key_skills=excluded.key_skills,
      date_posted=excluded.date_posted,description_summary=excluded.description_summary,status='active',last_verified=now(),verification_method='employer_feed_and_http_title',verified_url=excluded.verified_url,updated_at=now();
    total:=total+1;
  end loop;
  -- Absence from a paginated snapshot is not proof of closure. Stale entries become unverified.
  update jobpilot.jobs set status='unverified' where source_key='smartrecruiters' and owner_user_id is null and last_verified<now()-interval '48 hours';
  insert into jobpilot.source_registry(slug,name,ingestion_mode,status,homepage_url,last_ingested_at,notes)
    values('smartrecruiters','SmartRecruiters · Suiza y Liechtenstein','connector','active','https://www.smartrecruiters.com',now(),'Public employer API, CH/LI only. Detail title verified. Coverage: SGS, AccorHotel, LiechtensteinischeLandesverwaltung.')
    on conflict(slug) do update set last_ingested_at=now(),status='active';
  update jobpilot.ingestion_state set status=case when p_failed>0 then 'failed' else 'success' end,completed_at=now(),job_count=total,error_code=case when p_failed>0 then 'PARTIAL_SOURCE_FAILURE' else null end where source_key='smartrecruiters';
  insert into jobpilot.search_runs(started_at,completed_at,jobs_discovered,jobs_validated,jobs_active,metadata)
    select started_at,now(),total,total,total,jsonb_build_object('source','smartrecruiters','method','employer_feed_and_http_title','automated',true) from jobpilot.ingestion_state where source_key='smartrecruiters';
  return total;
end; $$;
revoke all on function jobpilot.ingest_regional_job_batch(jsonb,integer) from public,anon,authenticated;
grant execute on function jobpilot.ingest_regional_job_batch(jsonb,integer) to service_role;
