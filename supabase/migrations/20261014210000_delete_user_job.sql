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
