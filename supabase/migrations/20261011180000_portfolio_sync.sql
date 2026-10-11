-- Automatic Master Career Profile sync from the user's own portfolio (author-written, multilingual).
-- Not AI: values are copied verbatim from a source the user controls, so they bypass ai_suggestions
-- (AI_ARCHITECTURE.md §2 governs AI output only). Everything runs as the session user (RLS, no service role).
-- Manual edits always win: a synced row is only rewritten while it still matches what the last sync wrote
-- (external_hash); otherwise the sync reports a conflict and leaves the row alone.

-- 1. Provenance: 'portfolio_sync' is a user-authored source, never an AI one.
do $$
declare t text;
begin
  foreach t in array array['master_work_experiences','master_education','master_certifications','master_skills','master_languages'] loop
    execute format('alter table jobpilot.%I drop constraint %I', t, t||'_source_check');
    execute format($f$alter table jobpilot.%I add constraint %I check (source in ('user_entered','ai_extracted_approved','portfolio_sync'))$f$, t, t||'_source_check');
  end loop;
  foreach t in array array['master_work_experiences','master_education','master_certifications','master_languages','professional_profiles'] loop
    execute format('alter table jobpilot.%I add column external_key text check (length(external_key) between 1 and 100)', t);
    execute format($f$alter table jobpilot.%I add column external_hash text check (external_hash ~ '^[a-f0-9]{64}$')$f$, t);
    execute format('create unique index %I on jobpilot.%I(user_id, external_key) where external_key is not null and deleted_at is null', t||'_external_key', t);
  end loop;
end $$;

alter table jobpilot.master_personal_info add column photo_url text
  check (photo_url ~ '^https://[^\s/@]+/[^\s]*$' and length(photo_url) <= 500);

-- 2. Localized presentation of master rows (de/en, and es for profile-only fields). Never a fact store:
--    the CV falls back to the master row when a locale is missing.
create table jobpilot.master_translations (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_table text not null check (record_table in
    ('master_work_experiences','master_education','master_certifications','master_skills','master_languages','professional_profiles')),
  record_id uuid not null,
  locale text not null check (locale in ('es','de','en')),
  fields jsonb not null check (jsonb_typeof(fields) = 'object' and octet_length(fields::text) <= 20000),
  source text not null default 'user_entered' check (source in ('user_entered','portfolio_sync')),
  updated_at timestamptz not null default now(),
  primary key (user_id, record_table, record_id, locale)
);
alter table jobpilot.master_translations enable row level security;
alter table jobpilot.master_translations force row level security;
create policy master_translations_select_own on jobpilot.master_translations for select to authenticated using (user_id = (select auth.uid()));
create policy master_translations_insert_own on jobpilot.master_translations for insert to authenticated with check (user_id = (select auth.uid()));
create policy master_translations_update_own on jobpilot.master_translations for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy master_translations_delete_own on jobpilot.master_translations for delete to authenticated using (user_id = (select auth.uid()));
revoke all on jobpilot.master_translations from public, anon;
grant select, insert, update, delete on jobpilot.master_translations to authenticated;
grant select, insert, update, delete on jobpilot.master_translations to service_role;

-- 3. One portfolio source per user.
create table jobpilot.portfolio_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  source_url text not null check (source_url ~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/[A-Za-z0-9._~/-]*)?$' and length(source_url) <= 500),
  content_hash text check (content_hash ~ '^[a-f0-9]{64}$'),
  last_checked_at timestamptz,
  last_synced_at timestamptz,
  last_error text check (length(last_error) <= 100),
  last_report jsonb check (last_report is null or (jsonb_typeof(last_report) = 'object' and octet_length(last_report::text) <= 20000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table jobpilot.portfolio_links enable row level security;
alter table jobpilot.portfolio_links force row level security;
create policy portfolio_links_select_own on jobpilot.portfolio_links for select to authenticated using (user_id = (select auth.uid()));
create policy portfolio_links_insert_own on jobpilot.portfolio_links for insert to authenticated with check (user_id = (select auth.uid()));
create policy portfolio_links_update_own on jobpilot.portfolio_links for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy portfolio_links_delete_own on jobpilot.portfolio_links for delete to authenticated using (user_id = (select auth.uid()));
revoke all on jobpilot.portfolio_links from public, anon;
grant select, insert, update, delete on jobpilot.portfolio_links to authenticated;
grant select, insert, update, delete on jobpilot.portfolio_links to service_role;
create trigger portfolio_links_set_updated_at before update on jobpilot.portfolio_links for each row execute function jobpilot.set_updated_at();

-- 4. Apply a sync plan atomically as the session user (security invoker: RLS decides every write).
create function jobpilot.apply_portfolio_sync(p_plan jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  op jsonb; v jsonb; writes integer := 0; tbl text; master_col text;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_plan) <> 'object' or octet_length(p_plan::text) > 400000 then raise exception 'Invalid plan'; end if;

  for op in select value from jsonb_array_elements(coalesce(p_plan->'work','[]')) loop
    v := op->'values';
    if (op->>'insert')::boolean then
      insert into jobpilot.master_work_experiences(id,user_id,company,title,location,period_label,description,achievements,source,external_key,external_hash)
      values((op->>'id')::uuid,uid,v->>'company',v->>'title',v->>'location',v->>'period_label',null,coalesce(v->'achievements','[]'),'portfolio_sync',op->>'external_key',op->>'external_hash');
    elsif (op->>'write_values')::boolean then
      update jobpilot.master_work_experiences set company=v->>'company',title=v->>'title',location=v->>'location',period_label=v->>'period_label',
        start_date=null,end_date=null,description=null,achievements=coalesce(v->'achievements','[]'),source='portfolio_sync',source_suggestion_id=null,
        external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    else
      update jobpilot.master_work_experiences set external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    end if;
    writes := writes + 1;
  end loop;

  for op in select value from jsonb_array_elements(coalesce(p_plan->'education','[]')) loop
    v := op->'values';
    if (op->>'insert')::boolean then
      insert into jobpilot.master_education(id,user_id,institution,degree,description,source,external_key,external_hash)
      values((op->>'id')::uuid,uid,v->>'institution',v->>'degree',v->>'description','portfolio_sync',op->>'external_key',op->>'external_hash');
    elsif (op->>'write_values')::boolean then
      update jobpilot.master_education set institution=v->>'institution',degree=v->>'degree',description=v->>'description',field_of_study=null,
        start_date=null,end_date=null,source='portfolio_sync',source_suggestion_id=null,external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    else
      update jobpilot.master_education set external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    end if;
    writes := writes + 1;
  end loop;

  for op in select value from jsonb_array_elements(coalesce(p_plan->'certifications','[]')) loop
    v := op->'values';
    if (op->>'insert')::boolean then
      insert into jobpilot.master_certifications(id,user_id,name,issuing_organization,issue_date_label,source,external_key,external_hash)
      values((op->>'id')::uuid,uid,v->>'name',v->>'issuing_organization',v->>'issue_date_label','portfolio_sync',op->>'external_key',op->>'external_hash');
    elsif (op->>'write_values')::boolean then
      update jobpilot.master_certifications set name=v->>'name',issuing_organization=v->>'issuing_organization',issue_date_label=v->>'issue_date_label',
        source='portfolio_sync',source_suggestion_id=null,external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    else
      update jobpilot.master_certifications set external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    end if;
    writes := writes + 1;
  end loop;

  for op in select value from jsonb_array_elements(coalesce(p_plan->'languages','[]')) loop
    v := op->'values';
    if (op->>'insert')::boolean then
      insert into jobpilot.master_languages(id,user_id,language_name,proficiency,source,external_key,external_hash)
      values((op->>'id')::uuid,uid,v->>'language_name',v->>'proficiency','portfolio_sync',op->>'external_key',op->>'external_hash');
    elsif (op->>'write_values')::boolean then
      update jobpilot.master_languages set language_name=v->>'language_name',proficiency=v->>'proficiency',source='portfolio_sync',source_suggestion_id=null,
        external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    else
      update jobpilot.master_languages set external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    end if;
    writes := writes + 1;
  end loop;

  -- Skills are only ever added: existing skills (and their matching role) are never rewritten.
  for op in select value from jsonb_array_elements(coalesce(p_plan->'skills','[]')) loop
    v := op->'values';
    insert into jobpilot.master_skills(id,user_id,display_name,normalized_name,slug,category,source)
    values((op->>'id')::uuid,uid,v->>'display_name',v->>'normalized_name',v->>'slug',v->>'category','portfolio_sync')
    on conflict (user_id, normalized_name) do nothing;
    writes := writes + 1;
  end loop;

  for op in select value from jsonb_array_elements(coalesce(p_plan->'profiles','[]')) loop
    v := op->'values';
    if (op->>'write_values')::boolean then
      update jobpilot.professional_profiles set target_role=v->>'target_role',summary=v->>'summary',external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    else
      update jobpilot.professional_profiles set external_key=op->>'external_key',external_hash=op->>'external_hash'
      where id=(op->>'id')::uuid and user_id=uid and deleted_at is null;
    end if;
    writes := writes + 1;
  end loop;

  -- Selections: new items join the mapped profile; portfolio order is canonical; "include" stays the user's choice.
  for op in select value from jsonb_array_elements(coalesce(p_plan->'selections','[]')) loop
    tbl := case op->>'kind' when 'work' then 'pp_work_experiences' when 'education' then 'pp_education' when 'certifications' then 'pp_certifications'
      when 'languages' then 'pp_languages' when 'skills' then 'pp_skills' end;
    master_col := case op->>'kind' when 'work' then 'master_work_experience_id' when 'education' then 'master_education_id'
      when 'certifications' then 'master_certification_id' when 'languages' then 'master_language_id' when 'skills' then 'master_skill_id' end;
    if tbl is null then raise exception 'Invalid selection kind'; end if;
    execute format('insert into jobpilot.%I(professional_profile_id,%I,include,display_order) values($1,$2,true,$3)
      on conflict (professional_profile_id,%I) do update set display_order=excluded.display_order', tbl, master_col, master_col)
      using (op->>'profile_id')::uuid, (op->>'master_id')::uuid, (op->>'display_order')::integer;
    writes := writes + 1;
  end loop;

  -- Manual translations are never overwritten by the sync.
  for op in select value from jsonb_array_elements(coalesce(p_plan->'translations','[]')) loop
    insert into jobpilot.master_translations(user_id,record_table,record_id,locale,fields,source,updated_at)
    values(uid,op->>'record_table',(op->>'record_id')::uuid,op->>'locale',op->'fields','portfolio_sync',now())
    on conflict (user_id,record_table,record_id,locale) do update set fields=excluded.fields,updated_at=now()
      where jobpilot.master_translations.source='portfolio_sync';
    writes := writes + 1;
  end loop;

  if p_plan ? 'photo_url' and p_plan->>'photo_url' is not null then
    update jobpilot.master_personal_info set photo_url=p_plan->>'photo_url' where user_id=uid and photo_url is null;
  end if;

  insert into jobpilot.portfolio_links(user_id,source_url,content_hash,last_checked_at,last_synced_at,last_error,last_report)
  values(uid,p_plan#>>'{link,source_url}',p_plan#>>'{link,content_hash}',now(),now(),null,p_plan#>'{link,report}')
  on conflict (user_id) do update set source_url=excluded.source_url,content_hash=excluded.content_hash,last_checked_at=now(),
    last_synced_at=now(),last_error=null,last_report=excluded.last_report;
  return writes;
end $$;
revoke all on function jobpilot.apply_portfolio_sync(jsonb) from public, anon;
grant execute on function jobpilot.apply_portfolio_sync(jsonb) to authenticated;
