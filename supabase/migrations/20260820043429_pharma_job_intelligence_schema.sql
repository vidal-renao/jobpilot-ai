create extension if not exists pgcrypto;

create table if not exists jobpilot.sectors (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists jobpilot.subsectors (
  id uuid primary key default gen_random_uuid(),
  sector_id uuid not null references jobpilot.sectors(id) on delete cascade,
  slug text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists jobpilot.role_families (
  id uuid primary key default gen_random_uuid(),
  subsector_id uuid not null references jobpilot.subsectors(id) on delete cascade,
  slug text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists jobpilot.companies (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  logo_url text,
  careers_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists jobpilot.jobs (
  id uuid primary key default gen_random_uuid(),
  external_id text,
  fingerprint text unique not null,
  company_id uuid not null references jobpilot.companies(id) on delete restrict,
  sector_id uuid not null references jobpilot.sectors(id) on delete restrict,
  subsector_id uuid references jobpilot.subsectors(id) on delete set null,
  role_family_id uuid references jobpilot.role_families(id) on delete set null,
  position text not null,
  location text not null,
  canton text,
  contract_type text,
  workload text,
  work_model text,
  required_languages text[] not null default '{}',
  key_skills text[] not null default '{}',
  experience_required text,
  date_posted date,
  salary text,
  source_name text not null,
  source_url text not null,
  direct_job_url text not null,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  description_summary text,
  status text not null default 'active' check (status in ('active','expired','unverified')),
  last_verified timestamptz not null default now(),
  first_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists jobs_company_external_unique on jobpilot.jobs(company_id, external_id) where external_id is not null;
create index if not exists jobs_status_match_lookup on jobpilot.jobs(status, company_id, sector_id, location);

create table if not exists jobpilot.job_sources (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  source_name text not null,
  source_url text not null,
  is_official boolean not null default false,
  last_checked timestamptz not null default now(),
  validation_status text not null default 'verified' check (validation_status in ('verified','unverified','expired')),
  unique(job_id, source_url)
);

create table if not exists jobpilot.job_matches (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references jobpilot.jobs(id) on delete cascade,
  match_score int not null check (match_score between 0 and 100),
  match_level text not null,
  recommendation text not null,
  why_match text not null,
  gaps text[] not null default '{}',
  skills_score int not null check (skills_score between 0 and 100),
  experience_score int not null check (experience_score between 0 and 100),
  language_score int not null check (language_score between 0 and 100),
  location_score int not null check (location_score between 0 and 100),
  education_score int not null check (education_score between 0 and 100),
  seniority_score int not null check (seniority_score between 0 and 100),
  contract_score int not null check (contract_score between 0 and 100),
  calculated_at timestamptz not null default now()
);

create table if not exists jobpilot.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  status text not null default 'not_applied' check (status in ('not_applied','preparing','applied','interview','rejected','offer')),
  application_date date,
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, job_id)
);

create table if not exists jobpilot.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, job_id)
);

create table if not exists jobpilot.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists jobpilot.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_locations text[] not null default '{}',
  languages jsonb not null default '{}'::jsonb,
  skills text[] not null default '{}',
  certifications text[] not null default '{}',
  experience_summary text,
  scoring_weights jsonb not null default '{"experience":25,"skills":25,"languages":15,"location":10,"education":10,"seniority":10,"contract":5}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists jobpilot.search_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  companies_searched int not null default 0,
  jobs_discovered int not null default 0,
  jobs_validated int not null default 0,
  jobs_active int not null default 0,
  metadata jsonb not null default '{}'::jsonb
);

alter table jobpilot.sectors enable row level security;
alter table jobpilot.subsectors enable row level security;
alter table jobpilot.role_families enable row level security;
alter table jobpilot.companies enable row level security;
alter table jobpilot.jobs enable row level security;
alter table jobpilot.job_sources enable row level security;
alter table jobpilot.job_matches enable row level security;
alter table jobpilot.applications enable row level security;
alter table jobpilot.favorites enable row level security;
alter table jobpilot.notes enable row level security;
alter table jobpilot.user_profiles enable row level security;
alter table jobpilot.search_runs enable row level security;

create policy "public_read_sectors" on jobpilot.sectors for select to anon, authenticated using (true);
create policy "public_read_subsectors" on jobpilot.subsectors for select to anon, authenticated using (true);
create policy "public_read_role_families" on jobpilot.role_families for select to anon, authenticated using (true);
create policy "public_read_companies" on jobpilot.companies for select to anon, authenticated using (true);
create policy "public_read_active_jobs" on jobpilot.jobs for select to anon, authenticated using (status = 'active');
create policy "public_read_verified_sources" on jobpilot.job_sources for select to anon, authenticated using (validation_status = 'verified');
create policy "public_read_job_matches" on jobpilot.job_matches for select to anon, authenticated using (true);
create policy "public_read_search_runs" on jobpilot.search_runs for select to anon, authenticated using (true);

create policy "applications_select_own" on jobpilot.applications for select to authenticated using ((select auth.uid()) = user_id);
create policy "applications_insert_own" on jobpilot.applications for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "applications_update_own" on jobpilot.applications for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "applications_delete_own" on jobpilot.applications for delete to authenticated using ((select auth.uid()) = user_id);

create policy "favorites_select_own" on jobpilot.favorites for select to authenticated using ((select auth.uid()) = user_id);
create policy "favorites_insert_own" on jobpilot.favorites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "favorites_delete_own" on jobpilot.favorites for delete to authenticated using ((select auth.uid()) = user_id);

create policy "notes_select_own" on jobpilot.notes for select to authenticated using ((select auth.uid()) = user_id);
create policy "notes_insert_own" on jobpilot.notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "notes_update_own" on jobpilot.notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "notes_delete_own" on jobpilot.notes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "user_profiles_select_own" on jobpilot.user_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_profiles_insert_own" on jobpilot.user_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_profiles_update_own" on jobpilot.user_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant usage on schema jobpilot to anon, authenticated;
grant select on jobpilot.sectors, jobpilot.subsectors, jobpilot.role_families, jobpilot.companies, jobpilot.jobs, jobpilot.job_sources, jobpilot.job_matches, jobpilot.search_runs to anon, authenticated;
grant select, insert, update, delete on jobpilot.applications, jobpilot.favorites, jobpilot.notes to authenticated;
grant select, insert, update on jobpilot.user_profiles to authenticated;
