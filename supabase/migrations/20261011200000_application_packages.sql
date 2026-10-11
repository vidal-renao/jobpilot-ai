-- Application packages: a CV snapshot + cover letter prepared for one job, in the job's language.
-- Deterministic (templates + the user's own master data, no AI). Sending is always a manual user action.

alter table jobpilot.cvs drop constraint cvs_template_id_check;
alter table jobpilot.cvs add constraint cvs_template_id_check check (template_id in ('standard-v1','application-v2'));

create table jobpilot.application_packages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  cv_id uuid not null references jobpilot.cvs(id),
  locale text not null check (locale in ('de','en','es')),
  detected_locale text check (detected_locale in ('de','en','fr','es')),
  letter jsonb not null check (jsonb_typeof(letter) = 'object' and octet_length(letter::text) <= 30000),
  letter_edited boolean not null default false,
  gaps jsonb not null default '[]'::jsonb check (jsonb_typeof(gaps) = 'array' and octet_length(gaps::text) <= 10000),
  status text not null default 'draft' check (status in ('draft','sent','discarded')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_id),
  check ((status = 'draft') = (decided_at is null))
);
create index application_packages_user_status on jobpilot.application_packages(user_id, status, updated_at desc);
create index application_packages_cv on jobpilot.application_packages(cv_id);
create index application_packages_profile on jobpilot.application_packages(professional_profile_id);
create index application_packages_job on jobpilot.application_packages(job_id);
alter table jobpilot.application_packages enable row level security;
alter table jobpilot.application_packages force row level security;
create policy application_packages_select_own on jobpilot.application_packages for select to authenticated using (user_id = (select auth.uid()));
-- Writes must reference the caller's own CV and profile and a job the caller can see (jobs RLS applies inside EXISTS).
create policy application_packages_insert_own on jobpilot.application_packages for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from jobpilot.jobs j where j.id = job_id)
  and exists (select 1 from jobpilot.cvs c where c.id = cv_id and c.user_id = (select auth.uid()))
  and exists (select 1 from jobpilot.professional_profiles p where p.id = professional_profile_id and p.user_id = (select auth.uid()) and p.deleted_at is null));
create policy application_packages_update_own on jobpilot.application_packages for update to authenticated using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid())
  and exists (select 1 from jobpilot.cvs c where c.id = cv_id and c.user_id = (select auth.uid()))
  and exists (select 1 from jobpilot.professional_profiles p where p.id = professional_profile_id and p.user_id = (select auth.uid())));
create policy application_packages_delete_own on jobpilot.application_packages for delete to authenticated using (user_id = (select auth.uid()));
revoke all on jobpilot.application_packages from public, anon;
grant select, insert, update, delete on jobpilot.application_packages to authenticated;
grant select, insert, update, delete on jobpilot.application_packages to service_role;
create trigger application_packages_set_updated_at before update on jobpilot.application_packages for each row execute function jobpilot.set_updated_at();
