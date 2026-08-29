-- JobPilot source registry for scalable multi-source ingestion.
-- Applied to production Supabase before this file was committed; this file
-- versions the deployed DDL so repository history remains authoritative.

create table if not exists jobpilot.source_registry (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  ingestion_mode text not null check (ingestion_mode in ('email','web','connector','manual')),
  status text not null default 'active' check (status in ('active','pending','paused')),
  homepage_url text,
  notes text,
  last_ingested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table jobpilot.source_registry enable row level security;

drop policy if exists public_read_source_registry on jobpilot.source_registry;
create policy public_read_source_registry
  on jobpilot.source_registry
  for select
  to anon, authenticated
  using (true);

create index if not exists source_registry_status_idx
  on jobpilot.source_registry(status);

insert into jobpilot.source_registry
  (slug, name, ingestion_mode, status, homepage_url, notes)
values
  ('jobs-ch','Jobs.ch','email','active','https://www.jobs.ch','Alerts arrive through Outlook/Hotmail; web validation supplies canonical job URL and publication date.'),
  ('indeed','Indeed','email','active','https://ch.indeed.com','Alerts arrive through Outlook/Hotmail; canonical employer page preferred when available.'),
  ('job-room','Job-Room','email','active','https://www.job-room.ch','Employer contact requests are detected through arbeit.swiss email notifications.'),
  ('ostjobs','Ostjobs','email','pending','https://www.ostjob.ch','Ready for ingestion when alerts are detected in connected mailbox.'),
  ('coople','Coople','email','pending','https://www.coople.com/ch','Ready for ingestion when alerts are detected in connected mailbox.'),
  ('recruiters','Recruiters / direct employers','email','active',null,'Direct recruiter and company messages received through Outlook/Hotmail.'),
  ('web-validation','Public web validation','web','active',null,'Used to verify active status, canonical application URL and real publication date.')
on conflict (slug) do update set
  name = excluded.name,
  ingestion_mode = excluded.ingestion_mode,
  status = excluded.status,
  homepage_url = excluded.homepage_url,
  notes = excluded.notes,
  updated_at = now();
