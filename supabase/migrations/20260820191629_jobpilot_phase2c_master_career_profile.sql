-- JobPilot AI — Phase 2C: Master Career Profile + Professional Profiles.
-- Scope: docs/DATABASE.md §4 (master data) and §5 (professional profiles + junctions).
-- All objects in the jobpilot schema only. No auth.users trigger. No public schema changes.
--
-- Applied to project upuhppsbolpdpaighzfq via Supabase MCP apply_migration on 2026-08-20;
-- mirrored here for version control per docs/ARCHITECTURE.md §2 ("all schema changes ship
-- as migrations"), recovered verbatim from supabase_migrations.schema_migrations after the
-- local repo fell out of sync with the remote project. Do not re-apply manually — this file
-- documents what was already applied (version 20260820191629 in the project's migration
-- history), it is not a pending migration to run.

-- ============================================================================
-- 1. master_personal_info (1:1 per user)
-- ============================================================================
create table jobpilot.master_personal_info (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text,
  headline text,
  location text,
  phone text,
  contact_email text,
  linkedin_url text,
  portfolio_url text,
  github_url text,
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table jobpilot.master_personal_info is 'Master Career Profile — personal info, 1:1 per user. docs/DATABASE.md §4.';

-- ============================================================================
-- 2. master_work_experiences
-- ============================================================================
create table jobpilot.master_work_experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null,
  title text not null,
  location text,
  employment_type text check (employment_type in ('full_time','part_time','contract','internship','self_employed')),
  start_date date not null,
  end_date date,
  description text,
  achievements jsonb not null default '[]'::jsonb,
  source text not null default 'user_entered' check (source in ('user_entered','ai_extracted_approved')),
  source_suggestion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table jobpilot.master_work_experiences is 'Master Career Profile — work experience. docs/DATABASE.md §4. employment_type is a Phase 2C addition matching the Stitch Work Experience editor, not yet in docs/DATABASE.md prose.';

-- ============================================================================
-- 3. master_education
-- ============================================================================
create table jobpilot.master_education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  institution text not null,
  degree text,
  field_of_study text,
  start_date date,
  end_date date,
  description text,
  source text not null default 'user_entered' check (source in ('user_entered','ai_extracted_approved')),
  source_suggestion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table jobpilot.master_education is 'Master Career Profile — education. docs/DATABASE.md §4.';

-- ============================================================================
-- 4. master_certifications
-- ============================================================================
create table jobpilot.master_certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  issuing_organization text,
  issue_date date,
  expiry_date date,
  credential_id text,
  credential_url text,
  source text not null default 'user_entered' check (source in ('user_entered','ai_extracted_approved')),
  source_suggestion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table jobpilot.master_certifications is 'Master Career Profile — certifications. docs/DATABASE.md §4.';

-- ============================================================================
-- 5. master_skills — ADR-001: user-entered + normalized, no taxonomy in MVP
-- ============================================================================
create table jobpilot.master_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  normalized_name text not null,
  slug text not null,
  skill_taxonomy_id uuid, -- reserved, unpopulated in MVP, no FK yet (ADR-001)
  category text,
  proficiency text check (proficiency in ('beginner','intermediate','advanced','expert')),
  years_experience numeric,
  source text not null default 'user_entered' check (source in ('user_entered','ai_extracted_approved')),
  source_suggestion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, normalized_name)
);
comment on table jobpilot.master_skills is 'Master Career Profile — skills, user-entered + normalized (ADR-001). docs/DATABASE.md §4.';

-- ============================================================================
-- 6. master_languages
-- ============================================================================
create table jobpilot.master_languages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  language_name text not null,
  proficiency text not null check (proficiency in ('A1','A2','B1','B2','C1','C2','native')),
  source text not null default 'user_entered' check (source in ('user_entered','ai_extracted_approved')),
  source_suggestion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, language_name)
);
comment on table jobpilot.master_languages is 'Master Career Profile — languages. docs/DATABASE.md §4.';

-- ============================================================================
-- 7. professional_profiles — tailored views, never duplicate master facts
-- ============================================================================
create table jobpilot.professional_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_role text,
  target_industry text,
  summary text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
comment on table jobpilot.professional_profiles is 'Tailored views over master data — docs/DATABASE.md §5. Never duplicates master facts; junction tables reference master rows by id.';
-- Only one default/active profile per user.
create unique index professional_profiles_one_default_per_user
  on jobpilot.professional_profiles (user_id)
  where is_default and deleted_at is null;

-- ============================================================================
-- 8. Junction tables — selection only, FK to master rows, never a copy of fields
-- ============================================================================
create table jobpilot.pp_work_experiences (
  id uuid primary key default gen_random_uuid(),
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  master_work_experience_id uuid not null references jobpilot.master_work_experiences(id) on delete cascade,
  include boolean not null default true,
  display_order integer not null default 0,
  emphasis_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_profile_id, master_work_experience_id)
);

create table jobpilot.pp_education (
  id uuid primary key default gen_random_uuid(),
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  master_education_id uuid not null references jobpilot.master_education(id) on delete cascade,
  include boolean not null default true,
  display_order integer not null default 0,
  emphasis_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_profile_id, master_education_id)
);

create table jobpilot.pp_certifications (
  id uuid primary key default gen_random_uuid(),
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  master_certification_id uuid not null references jobpilot.master_certifications(id) on delete cascade,
  include boolean not null default true,
  display_order integer not null default 0,
  emphasis_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_profile_id, master_certification_id)
);

create table jobpilot.pp_languages (
  id uuid primary key default gen_random_uuid(),
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  master_language_id uuid not null references jobpilot.master_languages(id) on delete cascade,
  include boolean not null default true,
  display_order integer not null default 0,
  emphasis_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_profile_id, master_language_id)
);

create table jobpilot.pp_skills (
  id uuid primary key default gen_random_uuid(),
  professional_profile_id uuid not null references jobpilot.professional_profiles(id) on delete cascade,
  master_skill_id uuid not null references jobpilot.master_skills(id) on delete cascade,
  include boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_profile_id, master_skill_id)
);

comment on table jobpilot.pp_work_experiences is 'Junction: Professional Profile <-> master_work_experiences. No user_id column — ownership derived by joining professional_profiles.user_id (docs/SECURITY.md §1).';
comment on table jobpilot.pp_education is 'Junction: Professional Profile <-> master_education.';
comment on table jobpilot.pp_certifications is 'Junction: Professional Profile <-> master_certifications.';
comment on table jobpilot.pp_languages is 'Junction: Professional Profile <-> master_languages.';
comment on table jobpilot.pp_skills is 'Junction: Professional Profile <-> master_skills.';

-- ============================================================================
-- 9. updated_at triggers — reuse jobpilot.set_updated_at() from Phase 1B
-- ============================================================================
create trigger master_personal_info_set_updated_at before update on jobpilot.master_personal_info for each row execute function jobpilot.set_updated_at();
create trigger master_work_experiences_set_updated_at before update on jobpilot.master_work_experiences for each row execute function jobpilot.set_updated_at();
create trigger master_education_set_updated_at before update on jobpilot.master_education for each row execute function jobpilot.set_updated_at();
create trigger master_certifications_set_updated_at before update on jobpilot.master_certifications for each row execute function jobpilot.set_updated_at();
create trigger master_skills_set_updated_at before update on jobpilot.master_skills for each row execute function jobpilot.set_updated_at();
create trigger master_languages_set_updated_at before update on jobpilot.master_languages for each row execute function jobpilot.set_updated_at();
create trigger professional_profiles_set_updated_at before update on jobpilot.professional_profiles for each row execute function jobpilot.set_updated_at();
create trigger pp_work_experiences_set_updated_at before update on jobpilot.pp_work_experiences for each row execute function jobpilot.set_updated_at();
create trigger pp_education_set_updated_at before update on jobpilot.pp_education for each row execute function jobpilot.set_updated_at();
create trigger pp_certifications_set_updated_at before update on jobpilot.pp_certifications for each row execute function jobpilot.set_updated_at();
create trigger pp_languages_set_updated_at before update on jobpilot.pp_languages for each row execute function jobpilot.set_updated_at();
create trigger pp_skills_set_updated_at before update on jobpilot.pp_skills for each row execute function jobpilot.set_updated_at();

-- ============================================================================
-- 10. RLS — enable + force on every new table (docs/SECURITY.md §1-2)
-- ============================================================================
alter table jobpilot.master_personal_info enable row level security;
alter table jobpilot.master_personal_info force row level security;
alter table jobpilot.master_work_experiences enable row level security;
alter table jobpilot.master_work_experiences force row level security;
alter table jobpilot.master_education enable row level security;
alter table jobpilot.master_education force row level security;
alter table jobpilot.master_certifications enable row level security;
alter table jobpilot.master_certifications force row level security;
alter table jobpilot.master_skills enable row level security;
alter table jobpilot.master_skills force row level security;
alter table jobpilot.master_languages enable row level security;
alter table jobpilot.master_languages force row level security;
alter table jobpilot.professional_profiles enable row level security;
alter table jobpilot.professional_profiles force row level security;
alter table jobpilot.pp_work_experiences enable row level security;
alter table jobpilot.pp_work_experiences force row level security;
alter table jobpilot.pp_education enable row level security;
alter table jobpilot.pp_education force row level security;
alter table jobpilot.pp_certifications enable row level security;
alter table jobpilot.pp_certifications force row level security;
alter table jobpilot.pp_languages enable row level security;
alter table jobpilot.pp_languages force row level security;
alter table jobpilot.pp_skills enable row level security;
alter table jobpilot.pp_skills force row level security;

-- Master tables: owner-only SELECT/INSERT/UPDATE, no DELETE policy (soft-delete via UPDATE only).
create policy master_personal_info_select_own on jobpilot.master_personal_info for select to authenticated using (user_id = auth.uid());
create policy master_personal_info_insert_own on jobpilot.master_personal_info for insert to authenticated with check (user_id = auth.uid());
create policy master_personal_info_update_own on jobpilot.master_personal_info for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy master_work_experiences_select_own on jobpilot.master_work_experiences for select to authenticated using (user_id = auth.uid());
create policy master_work_experiences_insert_own on jobpilot.master_work_experiences for insert to authenticated with check (user_id = auth.uid());
create policy master_work_experiences_update_own on jobpilot.master_work_experiences for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy master_education_select_own on jobpilot.master_education for select to authenticated using (user_id = auth.uid());
create policy master_education_insert_own on jobpilot.master_education for insert to authenticated with check (user_id = auth.uid());
create policy master_education_update_own on jobpilot.master_education for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy master_certifications_select_own on jobpilot.master_certifications for select to authenticated using (user_id = auth.uid());
create policy master_certifications_insert_own on jobpilot.master_certifications for insert to authenticated with check (user_id = auth.uid());
create policy master_certifications_update_own on jobpilot.master_certifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy master_skills_select_own on jobpilot.master_skills for select to authenticated using (user_id = auth.uid());
create policy master_skills_insert_own on jobpilot.master_skills for insert to authenticated with check (user_id = auth.uid());
create policy master_skills_update_own on jobpilot.master_skills for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy master_languages_select_own on jobpilot.master_languages for select to authenticated using (user_id = auth.uid());
create policy master_languages_insert_own on jobpilot.master_languages for insert to authenticated with check (user_id = auth.uid());
create policy master_languages_update_own on jobpilot.master_languages for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy professional_profiles_select_own on jobpilot.professional_profiles for select to authenticated using (user_id = auth.uid());
create policy professional_profiles_insert_own on jobpilot.professional_profiles for insert to authenticated with check (user_id = auth.uid());
create policy professional_profiles_update_own on jobpilot.professional_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Junction tables: ownership derived via professional_profiles.user_id; WITH CHECK also
-- verifies the referenced master row belongs to the same user (tenant-safety of the
-- reference itself, not just the profile it hangs off).
create policy pp_work_experiences_select_own on jobpilot.pp_work_experiences for select to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_work_experiences.professional_profile_id and pp.user_id = auth.uid()));
create policy pp_work_experiences_insert_own on jobpilot.pp_work_experiences for insert to authenticated
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_work_experiences.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_work_experiences mwe where mwe.id = pp_work_experiences.master_work_experience_id and mwe.user_id = auth.uid())
  );
create policy pp_work_experiences_update_own on jobpilot.pp_work_experiences for update to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_work_experiences.professional_profile_id and pp.user_id = auth.uid()))
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_work_experiences.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_work_experiences mwe where mwe.id = pp_work_experiences.master_work_experience_id and mwe.user_id = auth.uid())
  );
create policy pp_work_experiences_delete_own on jobpilot.pp_work_experiences for delete to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_work_experiences.professional_profile_id and pp.user_id = auth.uid()));

create policy pp_education_select_own on jobpilot.pp_education for select to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_education.professional_profile_id and pp.user_id = auth.uid()));
create policy pp_education_insert_own on jobpilot.pp_education for insert to authenticated
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_education.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_education me where me.id = pp_education.master_education_id and me.user_id = auth.uid())
  );
create policy pp_education_update_own on jobpilot.pp_education for update to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_education.professional_profile_id and pp.user_id = auth.uid()))
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_education.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_education me where me.id = pp_education.master_education_id and me.user_id = auth.uid())
  );
create policy pp_education_delete_own on jobpilot.pp_education for delete to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_education.professional_profile_id and pp.user_id = auth.uid()));

create policy pp_certifications_select_own on jobpilot.pp_certifications for select to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_certifications.professional_profile_id and pp.user_id = auth.uid()));
create policy pp_certifications_insert_own on jobpilot.pp_certifications for insert to authenticated
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_certifications.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_certifications mc where mc.id = pp_certifications.master_certification_id and mc.user_id = auth.uid())
  );
create policy pp_certifications_update_own on jobpilot.pp_certifications for update to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_certifications.professional_profile_id and pp.user_id = auth.uid()))
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_certifications.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_certifications mc where mc.id = pp_certifications.master_certification_id and mc.user_id = auth.uid())
  );
create policy pp_certifications_delete_own on jobpilot.pp_certifications for delete to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_certifications.professional_profile_id and pp.user_id = auth.uid()));

create policy pp_languages_select_own on jobpilot.pp_languages for select to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_languages.professional_profile_id and pp.user_id = auth.uid()));
create policy pp_languages_insert_own on jobpilot.pp_languages for insert to authenticated
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_languages.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_languages ml where ml.id = pp_languages.master_language_id and ml.user_id = auth.uid())
  );
create policy pp_languages_update_own on jobpilot.pp_languages for update to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_languages.professional_profile_id and pp.user_id = auth.uid()))
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_languages.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_languages ml where ml.id = pp_languages.master_language_id and ml.user_id = auth.uid())
  );
create policy pp_languages_delete_own on jobpilot.pp_languages for delete to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_languages.professional_profile_id and pp.user_id = auth.uid()));

create policy pp_skills_select_own on jobpilot.pp_skills for select to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_skills.professional_profile_id and pp.user_id = auth.uid()));
create policy pp_skills_insert_own on jobpilot.pp_skills for insert to authenticated
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_skills.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_skills ms where ms.id = pp_skills.master_skill_id and ms.user_id = auth.uid())
  );
create policy pp_skills_update_own on jobpilot.pp_skills for update to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_skills.professional_profile_id and pp.user_id = auth.uid()))
  with check (
    exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_skills.professional_profile_id and pp.user_id = auth.uid())
    and exists (select 1 from jobpilot.master_skills ms where ms.id = pp_skills.master_skill_id and ms.user_id = auth.uid())
  );
create policy pp_skills_delete_own on jobpilot.pp_skills for delete to authenticated
  using (exists (select 1 from jobpilot.professional_profiles pp where pp.id = pp_skills.professional_profile_id and pp.user_id = auth.uid()));

-- ============================================================================
-- 11. Grants — opt-in, least-privilege (matches Phase 1B pattern). anon: nothing.
-- ============================================================================
grant select, insert, update on jobpilot.master_personal_info to authenticated;
grant select, insert, update on jobpilot.master_work_experiences to authenticated;
grant select, insert, update on jobpilot.master_education to authenticated;
grant select, insert, update on jobpilot.master_certifications to authenticated;
grant select, insert, update on jobpilot.master_skills to authenticated;
grant select, insert, update on jobpilot.master_languages to authenticated;
grant select, insert, update on jobpilot.professional_profiles to authenticated;
grant select, insert, update, delete on jobpilot.pp_work_experiences to authenticated;
grant select, insert, update, delete on jobpilot.pp_education to authenticated;
grant select, insert, update, delete on jobpilot.pp_certifications to authenticated;
grant select, insert, update, delete on jobpilot.pp_languages to authenticated;
grant select, insert, update, delete on jobpilot.pp_skills to authenticated;

grant select, insert, update, delete on jobpilot.master_personal_info to service_role;
grant select, insert, update, delete on jobpilot.master_work_experiences to service_role;
grant select, insert, update, delete on jobpilot.master_education to service_role;
grant select, insert, update, delete on jobpilot.master_certifications to service_role;
grant select, insert, update, delete on jobpilot.master_skills to service_role;
grant select, insert, update, delete on jobpilot.master_languages to service_role;
grant select, insert, update, delete on jobpilot.professional_profiles to service_role;
grant select, insert, update, delete on jobpilot.pp_work_experiences to service_role;
grant select, insert, update, delete on jobpilot.pp_education to service_role;
grant select, insert, update, delete on jobpilot.pp_certifications to service_role;
grant select, insert, update, delete on jobpilot.pp_languages to service_role;
grant select, insert, update, delete on jobpilot.pp_skills to service_role;
