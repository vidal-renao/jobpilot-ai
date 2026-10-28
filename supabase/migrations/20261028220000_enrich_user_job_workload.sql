-- enrich_user_job: a pasted posting that completes one of the user's own jobs (e.g. its e-mail alert)
-- can also store the workload it states ("80-100%"). Optional: null keeps the stored value, so every
-- existing caller keeps working. Same ownership rule (owner_user_id = auth.uid()), anon denied.
-- Scoped to the jobpilot schema; replaces the 5-argument overload (no other overload remains).
drop function if exists jobpilot.enrich_user_job(uuid, jsonb, text, text, text);
create or replace function jobpilot.enrich_user_job(p_job uuid, p_skills jsonb, p_summary text, p_location text default null, p_address text default null, p_workload text default null) returns void
language plpgsql security definer set search_path='' as $$
declare
  owner uuid := auth.uid();
  summary text := nullif(btrim(coalesce(p_summary,'')),'');
  place text := nullif(btrim(coalesce(p_location,'')),'');
  address text := nullif(btrim(coalesce(p_address,'')),'');
  pensum text := nullif(btrim(coalesce(p_workload,'')),'');
begin
  if owner is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_skills) <> 'array' or jsonb_array_length(p_skills) > 40
     or exists(select 1 from jsonb_array_elements(p_skills) s where jsonb_typeof(s) <> 'string' or length(s #>> '{}') not between 1 and 60) then
    raise exception 'Invalid skills';
  end if;
  if length(coalesce(summary,'')) > 2000 or length(coalesce(place,'')) > 300 or length(coalesce(address,'')) > 300 or length(coalesce(pensum,'')) > 50 then
    raise exception 'Field too long';
  end if;

  update jobpilot.jobs
     set key_skills = array(select jsonb_array_elements_text(p_skills)),
         description_summary = coalesce(summary, description_summary),
         location = coalesce(place, location),
         company_address = coalesce(address, company_address),
         workload = coalesce(pensum, workload),
         updated_at = now()
   where id = p_job and owner_user_id = owner;
  if not found then raise exception 'Job not found'; end if;
end; $$;

revoke all on function jobpilot.enrich_user_job(uuid, jsonb, text, text, text, text) from public, anon;
grant execute on function jobpilot.enrich_user_job(uuid, jsonb, text, text, text, text) to authenticated;
