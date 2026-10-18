-- Work commitment stated by the user (Master Career Profile, personal info). Used only by the
-- deterministic cover letter: each flag is a fact the user set themselves, never inferred.
alter table jobpilot.master_personal_info
  add column if not exists seeks_permanent boolean not null default false,
  add column if not exists open_to_travel boolean not null default false,
  add column if not exists open_to_relocation boolean not null default false,
  add column if not exists open_to_on_call boolean not null default false,
  add column if not exists flexible_hours boolean not null default false,
  add column if not exists daily_language_id uuid references jobpilot.master_languages(id) on delete set null;

-- The language used daily must be one of the same user's own languages (no cross-tenant references).
create or replace function jobpilot.check_daily_language_owner() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.daily_language_id is not null and not exists(
    select 1 from jobpilot.master_languages l where l.id = new.daily_language_id and l.user_id = new.user_id and l.deleted_at is null
  ) then
    raise exception 'Invalid daily language';
  end if;
  return new;
end; $$;
revoke all on function jobpilot.check_daily_language_owner() from public, anon, authenticated;

drop trigger if exists master_personal_info_daily_language on jobpilot.master_personal_info;
create trigger master_personal_info_daily_language
  before insert or update of daily_language_id, user_id on jobpilot.master_personal_info
  for each row execute function jobpilot.check_daily_language_owner();
