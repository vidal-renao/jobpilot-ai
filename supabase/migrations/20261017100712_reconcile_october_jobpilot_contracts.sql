-- Forward reconciliation of reviewed October contracts, scoped to jobpilot only.
-- Keeps all historical ledger rows and files. No blind repair or shared-schema changes.
-- Reapplies idempotent definitions after comparing live columns, policies and RPC bodies.
-- Live import_user_job had doubled regex backslashes; canonical source fixes valid URL/date input.
-- Supersedes legacy version mismatch 20261014161354 vs 20261014180000 and unrecorded
-- mail-status/delete contracts. Does not claim those historical versions were applied.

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


-- Phase 3: application status detected from the connected mailbox (authorised by the account owner
-- on 2026-10-14). Only metadata is kept: message id, kind, date and the matched job. No mail content.
create table if not exists jobpilot.application_mail_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  message_id text not null check (length(message_id) between 1 and 300),
  kind text not null check (kind in ('sent','received','interview','rejected')),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, message_id)
);
create index if not exists application_mail_events_user_job on jobpilot.application_mail_events(user_id, job_id, occurred_at desc);
alter table jobpilot.application_mail_events enable row level security;
alter table jobpilot.application_mail_events force row level security;
revoke all on jobpilot.application_mail_events from anon, authenticated;
grant select on jobpilot.application_mail_events to authenticated;
drop policy if exists application_mail_events_select_own on jobpilot.application_mail_events;
create policy application_mail_events_select_own on jobpilot.application_mail_events
  for select to authenticated using (user_id = (select auth.uid()));
-- Writes happen only in the scheduled mail sync (service role); clients can read their own rows.

-- One-time look-back for replies to applications made before this feature existed.
alter table jobpilot.mail_connections add column if not exists status_scan_since timestamptz;

-- Phase 4: phone notifications through ntfy. The topic is a random secret chosen in Settings.
alter table jobpilot.account_settings add column if not exists ntfy_topic text
  check (ntfy_topic is null or ntfy_topic ~ '^[A-Za-z0-9_-]{20,64}$');
alter table jobpilot.account_settings add column if not exists notified_at timestamptz;


-- The user can delete jobs that belong only to them (email alerts, pasted links, manual entries),
-- to keep their list and the database lean. Shared catalogue jobs (owner_user_id null) are never
-- deletable by a user; they expire through the 48 h freshness rule. Jobs with an application that
-- was actually sent (applied/interview/rejected/offer) are kept so the history is never lost.
-- SECURITY DEFINER because clients have no DELETE on jobs; the owner comes from auth.uid().
create or replace function jobpilot.delete_user_job(p_job uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  owner uuid := auth.uid();
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if exists(select 1 from jobpilot.applications
             where job_id = p_job and user_id = owner and status in ('applied','interview','rejected','offer')) then
    raise exception 'Job has a sent application';
  end if;
  -- Cascades to the caller's favorites, drafts, notes and match rows for this private job.
  delete from jobpilot.jobs where id = p_job and owner_user_id = owner;
  if not found then raise exception 'Job not found'; end if;
end; $$;

revoke all on function jobpilot.delete_user_job(uuid) from public, anon;
grant execute on function jobpilot.delete_user_job(uuid) to authenticated;
