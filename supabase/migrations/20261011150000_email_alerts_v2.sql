-- Email alerts v2: keep the literal skills and snippet read from the alert, and expose the
-- source's own job link as verified_url so email jobs appear in the radar (the alert link
-- comes from the job board itself; verification_method stays 'email_alert').

create or replace function jobpilot.ingest_email_jobs(p_message_id text, p_source text, p_received_at timestamptz, p_jobs jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare
  item jsonb; company uuid; sector uuid; total integer:=0; registry_name text; registry_url text; url_pattern text;
begin
  if p_message_id is null or length(p_message_id) not between 1 and 300 then raise exception 'Invalid message id'; end if;
  if jsonb_typeof(p_jobs) <> 'array' or jsonb_array_length(p_jobs)>200 then raise exception 'Invalid batch'; end if;
  url_pattern := case p_source
    when 'jobs-ch' then '^https://www[.]jobs[.]ch/(de|fr|en)/[a-z-]+/detail/[0-9a-f-]{36}/$'
    when 'jobup' then '^https://www[.]jobup[.]ch/(de|fr|en)/[a-z-]+/detail/[0-9a-f-]{36}/$'
    when 'indeed' then '^https://ch[.]indeed[.]com/viewjob[?]jk=[0-9a-f]{16}$'
    when 'linkedin' then '^https://www[.]linkedin[.]com/jobs/view/[0-9]{6,20}/$'
    when 'job-room' then '^https://www[.]job-room[.]ch/job-search/[0-9a-f-]{36}$'
    when 'ostjobs' then '^https://www[.]ostjob[.]ch/job/[a-z0-9-]{1,200}/[0-9]{3,12}$'
    else null end;
  if url_pattern is null then raise exception 'Unknown source'; end if;

  -- Idempotent: a redelivered message is acknowledged without writing twice.
  insert into jobpilot.inbound_messages(message_id,source_key,received_at) values(p_message_id,p_source,p_received_at)
  on conflict(message_id) do nothing;
  if not found then return 0; end if;

  select name, coalesce(homepage_url,'https://'||p_source) into registry_name, registry_url from jobpilot.source_registry where slug=p_source;
  if registry_name is null then raise exception 'Source not registered'; end if;
  insert into jobpilot.sectors(slug,name) values('source-unspecified','Sector not specified by source') on conflict(slug) do nothing;
  select id into sector from jobpilot.sectors where slug='source-unspecified';

  for item in select value from jsonb_array_elements(p_jobs) loop
    if coalesce(item->>'url','') !~ url_pattern or length(coalesce(item->>'title','')) not between 2 and 300
       or length(coalesce(item->>'externalId','')) not between 1 and 100
       or (item ? 'skills' and (jsonb_typeof(item->'skills') <> 'array' or jsonb_array_length(item->'skills') > 40
           or exists(select 1 from jsonb_array_elements(item->'skills') s where jsonb_typeof(s) <> 'string' or length(s #>> '{}') not between 1 and 60)))
       or length(coalesce(item->>'summary','')) > 600 then
      raise exception 'Invalid job item';
    end if;
    insert into jobpilot.companies(slug,name)
      values('email-'||md5(lower(coalesce(nullif(item->>'company',''),'Company not specified'))),left(coalesce(nullif(item->>'company',''),'Company not specified'),300))
      on conflict(slug) do update set name=excluded.name returning id into company;
    insert into jobpilot.jobs(fingerprint,external_id,company_id,sector_id,position,location,workload,key_skills,description_summary,date_posted,
      source_name,source_url,direct_job_url,status,last_verified,verification_method,verified_url,source_key)
    values('email:'||p_source||':'||(item->>'externalId'),item->>'externalId',company,sector,left(item->>'title',300),
      left(coalesce(nullif(item->>'location',''),'Location not specified'),300),left(nullif(item->>'workload',''),50),
      coalesce(array(select jsonb_array_elements_text(item->'skills')),'{}'),nullif(item->>'summary',''),null,
      registry_name,registry_url,item->>'url','active',now(),'email_alert',item->>'url',p_source)
    on conflict(fingerprint) do update set position=excluded.position,location=excluded.location,workload=coalesce(excluded.workload,jobpilot.jobs.workload),
      key_skills=case when cardinality(excluded.key_skills)>0 then excluded.key_skills else jobpilot.jobs.key_skills end,
      description_summary=coalesce(excluded.description_summary,jobpilot.jobs.description_summary),
      verified_url=excluded.verified_url,status='active',last_verified=now(),updated_at=now();
    total:=total+1;
  end loop;

  update jobpilot.inbound_messages set jobs_found=total where message_id=p_message_id;
  -- Alerts carry no closing date: email-only jobs not seen again for 21 days become unverified.
  update jobpilot.jobs set status='unverified' where verification_method='email_alert' and status='active' and last_verified<now()-interval '21 days';
  delete from jobpilot.inbound_messages where processed_at<now()-interval '90 days';
  update jobpilot.source_registry set last_ingested_at=now(),status='active' where slug=p_source;
  insert into jobpilot.search_runs(started_at,completed_at,jobs_discovered,jobs_validated,jobs_active,metadata)
    values(now(),now(),total,total,total,jsonb_build_object('source',p_source,'method','email_alert','automated',true));
  return total;
end; $$;
revoke all on function jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function jobpilot.ingest_email_jobs(text,text,timestamptz,jsonb) to service_role;

update jobpilot.jobs set verified_url=direct_job_url where verification_method='email_alert' and verified_url is null;
