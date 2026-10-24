-- Per-user «hide from my radar». Shared catalogue jobs (owner_user_id null) and jobs with a sent
-- application cannot be deleted; the user hides them instead. Only the caller's own rows exist here:
-- forced RLS, owner = auth.uid(), and a job can only be hidden when it is visible to the caller.
create table if not exists jobpilot.hidden_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
alter table jobpilot.hidden_jobs enable row level security;
alter table jobpilot.hidden_jobs force row level security;
revoke all on jobpilot.hidden_jobs from anon, authenticated;
grant select, insert, delete on jobpilot.hidden_jobs to authenticated;

drop policy if exists hidden_jobs_select_own on jobpilot.hidden_jobs;
create policy hidden_jobs_select_own on jobpilot.hidden_jobs
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists hidden_jobs_insert_own on jobpilot.hidden_jobs;
create policy hidden_jobs_insert_own on jobpilot.hidden_jobs
  for insert to authenticated with check (
    user_id = (select auth.uid())
    -- The jobs SELECT policy applies inside this check: other users' private jobs are not visible.
    and exists (select 1 from jobpilot.jobs j where j.id = job_id)
  );
drop policy if exists hidden_jobs_delete_own on jobpilot.hidden_jobs;
create policy hidden_jobs_delete_own on jobpilot.hidden_jobs
  for delete to authenticated using (user_id = (select auth.uid()));
