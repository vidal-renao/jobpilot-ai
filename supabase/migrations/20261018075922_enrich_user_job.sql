-- «Verificar encaje»: the user completes one of their own jobs (alert without description, pasted
-- link or manual entry) with the skills and summary detected in the posting text they pasted.
-- Only rows owned by the caller are touched (owner_user_id = auth.uid()); shared catalogue rows never.
-- SECURITY DEFINER because clients have no UPDATE on jobs; the owner comes from auth.uid() and is
-- never a parameter. No service role involved.
create or replace function jobpilot.enrich_user_job(p_job uuid, p_skills jsonb, p_summary text) returns void
language plpgsql security definer set search_path='' as $$
declare
  owner uuid := auth.uid();
  summary text := nullif(btrim(coalesce(p_summary,'')),'');
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_skills) <> 'array' or jsonb_array_length(p_skills) > 40
     or exists(select 1 from jsonb_array_elements(p_skills) s where jsonb_typeof(s) <> 'string' or length(s #>> '{}') not between 1 and 60) then
    raise exception 'Invalid skills';
  end if;
  if length(coalesce(summary,'')) > 2000 then raise exception 'Field too long'; end if;

  update jobpilot.jobs
     set key_skills = array(select jsonb_array_elements_text(p_skills)),
         description_summary = coalesce(summary, description_summary),
         updated_at = now()
   where id = p_job and owner_user_id = owner;
  if not found then raise exception 'Job not found'; end if;
end; $$;

revoke all on function jobpilot.enrich_user_job(uuid, jsonb, text) from public, anon;
grant execute on function jobpilot.enrich_user_job(uuid, jsonb, text) to authenticated;
