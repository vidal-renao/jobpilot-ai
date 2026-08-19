-- JobPilot AI — Phase 1B bootstrap migration.
-- Creates the first table in the jobpilot schema (jobpilot.profiles) to validate
-- the multi-user RLS architecture, per docs/DATABASE.md §3 and docs/SECURITY.md §1-2.
-- Deliberately minimal: no trigger on the shared auth.users table (this Supabase
-- project is shared across multiple apps), no domain tables yet.
--
-- Applied to project upuhppsbolpdpaighzfq via Supabase MCP apply_migration;
-- mirrored here for version control per docs/ARCHITECTURE.md §2 ("all schema
-- changes ship as migrations"). Do not re-apply manually — this file documents
-- what was already applied (version 20260819190629 in the project's migration
-- history), it is not a pending migration to run.

create table jobpilot.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  locale text not null default 'en' check (locale in ('en', 'de', 'es')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table jobpilot.profiles is
  'JobPilot AI — 1:1 extension of auth.users (docs/DATABASE.md §3). Phase 1B bootstrap table validating the multi-user RLS architecture. Row is created by application code on first authenticated request, not by a trigger on the shared auth.users table.';

-- RLS: deny-by-default, forced even for the table owner role (docs/SECURITY.md §2).
alter table jobpilot.profiles enable row level security;
alter table jobpilot.profiles force row level security;

create policy "profiles_select_own"
  on jobpilot.profiles
  for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_insert_own"
  on jobpilot.profiles
  for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_update_own"
  on jobpilot.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- No DELETE policy: profiles are soft-deleted via UPDATE ... SET deleted_at (docs/SECURITY.md §8),
-- never hard-deleted by the client. Hard delete only happens via the service-role account
-- deletion cascade (docs/SECURITY.md §8), which bypasses RLS by design.

-- updated_at maintenance trigger — SECURITY INVOKER (default), schema-qualified, no
-- SECURITY DEFINER workaround, scoped to this table only.
create or replace function jobpilot.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on jobpilot.profiles
  for each row
  execute function jobpilot.set_updated_at();

-- Explicit, minimal grants (opt-in exposure — matches Supabase's current guidance to make
-- Data API reachability explicit rather than relying on broad default privileges).
-- anon gets nothing: this table has no unauthenticated use case (docs/SECURITY.md §2).
grant usage on schema jobpilot to authenticated;
grant select, insert, update on jobpilot.profiles to authenticated;
grant select, insert, update, delete on jobpilot.profiles to service_role;
