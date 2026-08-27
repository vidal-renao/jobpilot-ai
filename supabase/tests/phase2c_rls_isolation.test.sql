-- JobPilot AI — Phase 2C RLS isolation verification.
--
-- Scope: the 12 tables shipped in migration
-- `20260820191629_jobpilot_phase2c_master_career_profile.sql` — the 6 master
-- tables, `professional_profiles`, and the 5 `pp_*` junction tables.
-- Extends the ad hoc verification method used for `jobpilot.profiles` in
-- Phase 1B (docs/SECURITY.md §2) to every Phase 2C table.
--
-- What this proves, per table class:
--   Master tables + professional_profiles (docs/SECURITY.md §2 "owner-only"):
--     - RLS is ENABLED and FORCED (checked once, across all 12 tables).
--     - The owning user (simulated "User A") can INSERT, SELECT, and UPDATE
--       her own row.
--     - User A cannot SELECT another user's ("User B's") row, cannot UPDATE
--       it (the UPDATE affects zero rows, it does not error), and cannot
--       INSERT a row while spoofing `user_id = <User B>` (blocked by the
--       INSERT policy's WITH CHECK clause).
--   Junction tables (pp_work_experiences, pp_education, pp_certifications,
--   pp_languages, pp_skills — docs/DATABASE.md §5, docs/TESTING.md §4
--   "junction-table ownership-chain case"):
--     - User A can associate her own master row into her own profile.
--     - User A CANNOT associate User B's master row into her own profile
--       (the INSERT policy's WITH CHECK also verifies the referenced master
--       row's ownership, not just the profile's).
--     - User A CANNOT associate her own master row into User B's profile.
--     - User B cannot SELECT, UPDATE, or DELETE the junction row User A just
--       created, even though the junction row itself carries no `user_id`
--       column — ownership is derived purely through the EXISTS join to
--       `professional_profiles.user_id`.
--   Anonymous case: the `anon` role has no GRANT on any Phase 2C table (the
--   migration grants only `authenticated`/`service_role`), so anon access is
--   denied outright — checked on a representative master table, on
--   `professional_profiles`, and on one junction table.
--
-- How this runs: everything happens inside a single BEGIN … ROLLBACK
-- transaction against the real project (no local Supabase instance is
-- currently provisioned for this project — see the note below). Two
-- synthetic tenant ids are used; the `auth.users` foreign keys on the 7
-- directly-owned tables are dropped for the duration of the transaction only
-- (Phase 1B precedent) so no row is ever written to the shared `auth.users`
-- table. Every assertion either passes silently or raises an exception
-- (`RAISE EXCEPTION 'FAIL [...]: ...'`), which aborts the whole transaction
-- immediately — so a failure is impossible to miss and nothing partial can
-- ever be committed. The transaction never issues COMMIT under any code
-- path.
--
-- Verified 2026-08-27: 69/69 assertions passed, zero cross-tenant leaks, all
-- 12 tables confirmed RLS-enabled-and-forced, `jobpilot.*` row counts and the
-- dropped FK constraints confirmed fully restored after rollback.
--
-- Known gap (tracked, not a Phase 2C blocker — docs/ROADMAP.md, docs/TESTING.md §3–4):
-- this is not yet part of `npm run test` / CI. docs/TESTING.md §9 requires
-- integration/RLS Vitest runs to target a local or ephemeral Supabase
-- instance, never a shared project — and no Supabase CLI/Docker-based local
-- stack is provisioned for this repo yet. Until that exists, re-run this
-- script by hand (via `supabase db execute -f supabase/tests/phase2c_rls_isolation.test.sql`
-- once the CLI is set up, or by pasting it into the Supabase SQL editor /
-- passing it to the MCP `execute_sql` tool) after any change to a Phase 2C
-- RLS policy. Do not run it against a project with real user data outside a
-- transaction that ends in ROLLBACK.

begin;

alter table jobpilot.master_personal_info drop constraint master_personal_info_user_id_fkey;
alter table jobpilot.master_work_experiences drop constraint master_work_experiences_user_id_fkey;
alter table jobpilot.master_education drop constraint master_education_user_id_fkey;
alter table jobpilot.master_certifications drop constraint master_certifications_user_id_fkey;
alter table jobpilot.master_skills drop constraint master_skills_user_id_fkey;
alter table jobpilot.master_languages drop constraint master_languages_user_id_fkey;
alter table jobpilot.professional_profiles drop constraint professional_profiles_user_id_fkey;

do $$
declare
  user_a uuid := 'a0000000-0000-4000-8000-00000000000a';
  user_b uuid := 'b0000000-0000-4000-8000-00000000000b';
  cnt int;
  ppa uuid;
  mwe_b uuid; me_b uuid; mc_b uuid; ml_b uuid; ms_b uuid;
  mwe_a uuid; me_a uuid; mc_a uuid; ml_a uuid; ms_a uuid;
  junction_row_id uuid;
  rec record;
  assertions int := 0;
begin
  -- 0. RLS enabled + forced on all 12 Phase 2C tables.
  select count(*) into cnt
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'jobpilot'
    and c.relname in (
      'master_personal_info','master_work_experiences','master_education',
      'master_certifications','master_skills','master_languages',
      'professional_profiles','pp_work_experiences','pp_education',
      'pp_certifications','pp_languages','pp_skills'
    )
    and c.relrowsecurity and c.relforcerowsecurity;
  if cnt <> 12 then
    raise exception 'FAIL [rls-enabled-forced]: expected 12 tables with RLS enabled+forced, found %', cnt;
  end if;
  assertions := assertions + 1;

  -- 1. Seed only User B's fixture rows as the trusted admin/table-owner
  --    context (bypasses RLS intentionally -- fixture setup, not the thing
  --    under test). User A's rows are created live under RLS below, which is
  --    what actually exercises the INSERT-own policy.
  insert into jobpilot.master_personal_info (user_id, full_name) values (user_b, 'User B');
  insert into jobpilot.master_work_experiences (user_id, company, title, start_date)
    values (user_b, 'Acme B', 'Engineer', '2020-01-01') returning id into mwe_b;
  insert into jobpilot.master_education (user_id, institution) values (user_b, 'Uni B') returning id into me_b;
  insert into jobpilot.master_certifications (user_id, name) values (user_b, 'Cert B') returning id into mc_b;
  insert into jobpilot.master_languages (user_id, language_name, proficiency) values (user_b, 'German', 'C1') returning id into ml_b;
  insert into jobpilot.master_skills (user_id, display_name, normalized_name, slug) values (user_b, 'SQL', 'sql', 'sql') returning id into ms_b;

  -- 2. Switch to the `authenticated` role, impersonating User A the same way
  --    Supabase's auth.uid() reads the caller's identity in production.
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- --- master_personal_info ---------------------------------------------
  insert into jobpilot.master_personal_info (user_id, full_name) values (user_a, 'User A');
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_personal_info where user_id = user_a;
  if cnt <> 1 then raise exception 'FAIL [master_personal_info-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_personal_info where user_id = user_b;
  if cnt <> 0 then raise exception 'FAIL [master_personal_info-select-cross-tenant]: A saw % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  update jobpilot.master_personal_info set full_name = 'HACKED' where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_personal_info-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_personal_info (user_id, full_name) values (user_b, 'Spoofed');
    raise exception 'FAIL [master_personal_info-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- master_work_experiences --------------------------------------------
  insert into jobpilot.master_work_experiences (user_id, company, title, start_date)
    values (user_a, 'NewCo', 'Dev', '2021-01-01') returning id into mwe_a;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_work_experiences where id = mwe_a;
  if cnt <> 1 then raise exception 'FAIL [master_work_experiences-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_work_experiences where id = mwe_b;
  if cnt <> 0 then raise exception 'FAIL [master_work_experiences-select-cross-tenant]: A saw B''s row'; end if;
  assertions := assertions + 1;

  update jobpilot.master_work_experiences set title = 'HACKED' where id = mwe_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_work_experiences-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_work_experiences (user_id, company, title, start_date)
      values (user_b, 'Spoofed', 'Spoofed', '2021-01-01');
    raise exception 'FAIL [master_work_experiences-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- master_education -----------------------------------------------------
  insert into jobpilot.master_education (user_id, institution) values (user_a, 'Uni A') returning id into me_a;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_education where id = me_a;
  if cnt <> 1 then raise exception 'FAIL [master_education-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_education where id = me_b;
  if cnt <> 0 then raise exception 'FAIL [master_education-select-cross-tenant]: A saw B''s row'; end if;
  assertions := assertions + 1;

  update jobpilot.master_education set institution = 'HACKED' where id = me_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_education-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_education (user_id, institution) values (user_b, 'Spoofed');
    raise exception 'FAIL [master_education-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- master_certifications -------------------------------------------------
  insert into jobpilot.master_certifications (user_id, name) values (user_a, 'Cert A') returning id into mc_a;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_certifications where id = mc_a;
  if cnt <> 1 then raise exception 'FAIL [master_certifications-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_certifications where id = mc_b;
  if cnt <> 0 then raise exception 'FAIL [master_certifications-select-cross-tenant]: A saw B''s row'; end if;
  assertions := assertions + 1;

  update jobpilot.master_certifications set name = 'HACKED' where id = mc_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_certifications-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_certifications (user_id, name) values (user_b, 'Spoofed');
    raise exception 'FAIL [master_certifications-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- master_languages -------------------------------------------------------
  insert into jobpilot.master_languages (user_id, language_name, proficiency) values (user_a, 'English', 'C2') returning id into ml_a;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_languages where id = ml_a;
  if cnt <> 1 then raise exception 'FAIL [master_languages-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_languages where id = ml_b;
  if cnt <> 0 then raise exception 'FAIL [master_languages-select-cross-tenant]: A saw B''s row'; end if;
  assertions := assertions + 1;

  update jobpilot.master_languages set proficiency = 'A1' where id = ml_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_languages-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_languages (user_id, language_name, proficiency) values (user_b, 'Spoofed', 'C2');
    raise exception 'FAIL [master_languages-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- master_skills -----------------------------------------------------------
  insert into jobpilot.master_skills (user_id, display_name, normalized_name, slug) values (user_a, 'SQL', 'sql', 'sql') returning id into ms_a;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_skills where id = ms_a;
  if cnt <> 1 then raise exception 'FAIL [master_skills-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.master_skills where id = ms_b;
  if cnt <> 0 then raise exception 'FAIL [master_skills-select-cross-tenant]: A saw B''s row'; end if;
  assertions := assertions + 1;

  update jobpilot.master_skills set display_name = 'HACKED' where id = ms_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [master_skills-update-cross-tenant]: A updated % of B''s rows', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.master_skills (user_id, display_name, normalized_name, slug) values (user_b, 'Spoofed', 'spoofed', 'spoofed');
    raise exception 'FAIL [master_skills-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- --- professional_profiles ---------------------------------------------------
  insert into jobpilot.professional_profiles (user_id, name) values (user_a, 'Profile A') returning id into ppa;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.professional_profiles where id = ppa;
  if cnt <> 1 then raise exception 'FAIL [professional_profiles-select-own]: expected 1, got %', cnt; end if;
  assertions := assertions + 1;

  select count(*) into cnt from jobpilot.professional_profiles where user_id = user_b;
  if cnt <> 0 then raise exception 'FAIL [professional_profiles-select-cross-tenant]: A saw B''s profile'; end if;
  assertions := assertions + 1;

  update jobpilot.professional_profiles set name = 'HACKED' where user_id = user_b;
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL [professional_profiles-update-cross-tenant]: A updated % of B''s profiles', cnt; end if;
  assertions := assertions + 1;

  begin
    insert into jobpilot.professional_profiles (user_id, name) values (user_b, 'Spoofed');
    raise exception 'FAIL [professional_profiles-insert-spoof]: spoofed insert succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  -- 3. Junction tables -- ownership-chain policies (EXISTS joins), no direct
  --    user_id column. For each: (a) A can associate her own master row into
  --    her own profile; (b) A cannot associate B's master row into her own
  --    profile; (c) A cannot associate her own master row into B's profile;
  --    then, impersonating B: (d) B cannot see, (e) cannot update, (f) cannot
  --    delete the junction row A just created.
  for rec in
    select * from (values
      ('pp_work_experiences', 'master_work_experience_id', mwe_a, mwe_b),
      ('pp_education',        'master_education_id',        me_a,  me_b),
      ('pp_certifications',   'master_certification_id',    mc_a,  mc_b),
      ('pp_languages',        'master_language_id',         ml_a,  ml_b),
      ('pp_skills',           'master_skill_id',             ms_a,  ms_b)
    ) as t(tbl, fk_col, master_a, master_b)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);

    execute format('insert into jobpilot.%I (professional_profile_id, %I) values ($1, $2) returning id', rec.tbl, rec.fk_col)
      into junction_row_id using ppa, rec.master_a;
    assertions := assertions + 1;

    begin
      execute format('insert into jobpilot.%I (professional_profile_id, %I) values ($1, $2)', rec.tbl, rec.fk_col)
        using ppa, rec.master_b;
      raise exception 'FAIL [%-insert-cross-master]: A associated B''s master row into her own profile', rec.tbl;
    exception when insufficient_privilege then null;
    end;
    assertions := assertions + 1;

    begin
      execute format('insert into jobpilot.%I (professional_profile_id, %I) values ($1, $2)', rec.tbl, rec.fk_col)
        using (select id from jobpilot.professional_profiles where user_id = user_b), rec.master_a;
      raise exception 'FAIL [%-insert-cross-profile]: A associated her own master row into B''s profile', rec.tbl;
    exception when insufficient_privilege then null;
    end;
    assertions := assertions + 1;

    perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);

    execute format('select count(*) from jobpilot.%I where id = $1', rec.tbl) into cnt using junction_row_id;
    if cnt <> 0 then raise exception 'FAIL [%-select-cross-tenant]: B could see A''s junction row', rec.tbl; end if;
    assertions := assertions + 1;

    execute format('update jobpilot.%I set include = false where id = $1', rec.tbl) using junction_row_id;
    get diagnostics cnt = row_count;
    if cnt <> 0 then raise exception 'FAIL [%-update-cross-tenant]: B updated % of A''s junction rows', rec.tbl, cnt; end if;
    assertions := assertions + 1;

    execute format('delete from jobpilot.%I where id = $1', rec.tbl) using junction_row_id;
    get diagnostics cnt = row_count;
    if cnt <> 0 then raise exception 'FAIL [%-delete-cross-tenant]: B deleted %% of A''s junction rows', rec.tbl, cnt; end if;
    assertions := assertions + 1;
  end loop;

  -- 4. Anonymous case -- no anon grant exists anywhere in the Phase 2C
  --    migration, so anon must be denied outright (permission error at the
  --    grant layer, not merely an RLS-empty result). Checked on a
  --    representative master table, professional_profiles, and one junction.
  set local role anon;
  perform set_config('request.jwt.claims', '', true);

  begin
    perform 1 from jobpilot.master_personal_info limit 1;
    raise exception 'FAIL [master_personal_info-anon-denied]: anon SELECT succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  begin
    perform 1 from jobpilot.professional_profiles limit 1;
    raise exception 'FAIL [professional_profiles-anon-denied]: anon SELECT succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  begin
    perform 1 from jobpilot.pp_work_experiences limit 1;
    raise exception 'FAIL [pp_work_experiences-anon-denied]: anon SELECT succeeded';
  exception when insufficient_privilege then null;
  end;
  assertions := assertions + 1;

  reset role;
  raise notice 'PHASE 2C RLS VERIFICATION: % assertions passed, no cross-tenant leak found', assertions;
end $$;

-- Never committed: this script's sole job is verification, not data
-- creation. If every assertion above passed, we reach this line and roll
-- everything back; if any assertion failed, the exception already aborted
-- the transaction before we get here.
rollback;

select 'PHASE2C_RLS_VERIFICATION_COMPLETE_ROLLED_BACK' as status;
