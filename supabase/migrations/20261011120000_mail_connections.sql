-- Outlook/Hotmail mailbox connections (Microsoft Graph, delegated Mail.Read).
-- Refresh tokens are AES-256-GCM encrypted by the app (key outside the database)
-- and never readable by clients: authenticated users see status columns only.

create table jobpilot.mail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'microsoft' check (provider = 'microsoft'),
  account_email text not null check (length(account_email) between 3 and 320),
  refresh_token_enc text not null check (length(refresh_token_enc) between 20 and 20000),
  status text not null default 'active' check (status in ('active','revoked')),
  last_error text check (last_error is null or length(last_error) <= 64),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, account_email)
);
alter table jobpilot.mail_connections enable row level security;
alter table jobpilot.mail_connections force row level security;

revoke all on jobpilot.mail_connections from public, anon, authenticated;
-- Column-level grant: the encrypted token column is never selectable by clients.
grant select (id, provider, account_email, status, last_error, last_synced_at, created_at) on jobpilot.mail_connections to authenticated;
grant delete on jobpilot.mail_connections to authenticated;
grant select, insert, update, delete on jobpilot.mail_connections to service_role;

create policy mail_connections_owner_read on jobpilot.mail_connections
  for select to authenticated using (user_id = (select auth.uid()));
create policy mail_connections_owner_disconnect on jobpilot.mail_connections
  for delete to authenticated using (user_id = (select auth.uid()));

create index mail_connections_active on jobpilot.mail_connections(status) where status = 'active';

create trigger mail_connections_set_updated_at before update on jobpilot.mail_connections
  for each row execute function jobpilot.set_updated_at();
