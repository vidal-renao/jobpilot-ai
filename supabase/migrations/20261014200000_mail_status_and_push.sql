-- Phase 3: application status detected from the connected mailbox (authorised by the account owner
-- on 2026-10-14). Only metadata is kept: message id, kind, date and the matched job. No mail content.
create table if not exists jobpilot.application_mail_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references jobpilot.jobs(id) on delete cascade,
  message_id text not null check (length(message_id) between 1 and 300),
  kind text not null check (kind in ('sent','received','interview','rejected')),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, message_id)
);
create index if not exists application_mail_events_user_job on jobpilot.application_mail_events(user_id, job_id, occurred_at desc);
alter table jobpilot.application_mail_events enable row level security;
alter table jobpilot.application_mail_events force row level security;
revoke all on jobpilot.application_mail_events from anon, authenticated;
grant select on jobpilot.application_mail_events to authenticated;
drop policy if exists application_mail_events_select_own on jobpilot.application_mail_events;
create policy application_mail_events_select_own on jobpilot.application_mail_events
  for select to authenticated using (user_id = (select auth.uid()));
-- Writes happen only in the scheduled mail sync (service role); clients can read their own rows.

-- One-time look-back for replies to applications made before this feature existed.
alter table jobpilot.mail_connections add column if not exists status_scan_since timestamptz;

-- Phase 4: phone notifications through ntfy. The topic is a random secret chosen in Settings.
alter table jobpilot.account_settings add column if not exists ntfy_topic text
  check (ntfy_topic is null or ntfy_topic ~ '^[A-Za-z0-9_-]{20,64}$');
alter table jobpilot.account_settings add column if not exists notified_at timestamptz;
