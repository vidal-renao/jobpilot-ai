-- Jobs added by the user themselves: pasted from any portal link, or entered by hand for an
-- application made outside JobPilot. Rows are private to the caller (owner_user_id = auth.uid()).
-- SECURITY DEFINER because clients have no INSERT on jobs/companies; the function derives the
-- owner from auth.uid() and never accepts it as a parameter (no service role involved).

insert into jobpilot.source_registry(slug,name,ingestion_mode,status,homepage_url,notes)
values('user-link','Enlace o alta manual','manual','active',null,'Ofertas añadidas por el propio usuario: enlace de cualquier portal o candidatura externa')
on conflict(slug) do update set name=excluded.name, ingestion_mode=excluded.ingestion_mode, status='active', notes=excluded.notes, updated_at=now();

create or replace function jobpilot.import_user_job(p_job jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  owner uuid := auth.uid();
  url text := nullif(btrim(coalesce(p_job->>'url','')),'');
  title text := btrim(coalesce(p_job->>'title',''));
  company_name text := coalesce(nullif(btrim(coalesce(p_job->>'company','')),''),'Empresa no indicada');
  location text := coalesce(nullif(btrim(coalesce(p_job->>'location','')),''),'Ubicación no indicada');
  summary text := nullif(btrim(coalesce(p_job->>'summary','')),'');
  workload text := nullif(btrim(coalesce(p_job->>'workload','')),'');
  host text;
  company uuid; sector uuid; job uuid;
  recent integer;
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_job) <> 'object' then raise exception 'Invalid job'; end if;
  if length(title) not between 2 and 300 then raise exception 'Invalid title'; end if;
  if length(company_name) > 300 or length(location) > 300 or length(coalesce(summary,'')) > 2000 or length(coalesce(workload,'')) > 50 then
    raise exception 'Field too long';
  end if;
  if url is not null and (length(url) > 2000 or url !~ '^https://[^/?#\s]+([/?#]\S*)?$') then raise exception 'Invalid URL'; end if;
  if p_job ? 'skills' and (jsonb_typeof(p_job->'skills') <> 'array' or jsonb_array_length(p_job->'skills') > 40
     or exists(select 1 from jsonb_array_elements(p_job->'skills') s where jsonb_typeof(s) <> 'string' or length(s #>> '{}') not between 1 and 60)) then
    raise exception 'Invalid skills';
  end if;
  if p_job ? 'datePosted' and nullif(p_job->>'datePosted','') is not null and (p_job->>'datePosted') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid date';
  end if;

  -- Abuse guard: at most 60 user-added jobs per rolling day.
  select count(*) into recent from jobpilot.jobs
   where owner_user_id = owner and verification_method in ('user_link','user_manual') and created_at > now() - interval '1 day';
  if recent >= 60 then raise exception 'Daily import limit reached'; end if;

  host := case when url is null then null else substring(url from '^https://([^/?#:]+)') end;

  insert into jobpilot.sectors(slug,name) values('source-unspecified','Sector not specified by source') on conflict(slug) do nothing;
  select id into sector from jobpilot.sectors where slug='source-unspecified';
  insert into jobpilot.companies(slug,name)
    values('user-'||md5(lower(company_name)),left(company_name,300))
    on conflict(slug) do update set name=excluded.name returning id into company;

  insert into jobpilot.jobs(owner_user_id,fingerprint,company_id,sector_id,position,location,workload,key_skills,description_summary,date_posted,
      source_name,source_url,direct_job_url,status,last_verified,verification_method,verified_url,source_key)
  values(owner,
    -- Same link → same row (fragment and trailing slash ignored); manual entries are keyed by company + title.
    case when url is null then 'manual:'||owner||':'||md5(lower(company_name)||'|'||lower(title))
         else 'link:'||owner||':'||md5(lower(regexp_replace(regexp_replace(url,'#.*$',''),'/+$',''))) end,
    company, sector, left(title,300), left(location,300), workload,
    coalesce(array(select jsonb_array_elements_text(p_job->'skills')),'{}'),
    summary, nullif(p_job->>'datePosted','')::date,
    coalesce(host,'Alta manual'), coalesce(url,''), coalesce(url,''), 'active', now(),
    case when url is null then 'user_manual' else 'user_link' end, url, 'user-link')
  on conflict(fingerprint) do update set position=excluded.position, location=excluded.location, company_id=excluded.company_id,
    workload=coalesce(excluded.workload,jobpilot.jobs.workload),
    key_skills=case when cardinality(excluded.key_skills)>0 then excluded.key_skills else jobpilot.jobs.key_skills end,
    description_summary=coalesce(excluded.description_summary,jobpilot.jobs.description_summary),
    date_posted=coalesce(excluded.date_posted,jobpilot.jobs.date_posted),
    status='active', last_verified=now(), updated_at=now()
  -- A fingerprint can only ever belong to its owner (it embeds owner id), so this never touches another user's row.
  where jobpilot.jobs.owner_user_id = owner
  returning id into job;
  if job is null then raise exception 'Import failed'; end if;

  update jobpilot.source_registry set last_ingested_at=now() where slug='user-link';
  return job;
end; $$;

revoke all on function jobpilot.import_user_job(jsonb) from public, anon;
grant execute on function jobpilot.import_user_job(jsonb) to authenticated;
