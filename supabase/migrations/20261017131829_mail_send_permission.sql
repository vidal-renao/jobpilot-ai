-- Opt-in sending (owner sign-off 2026-10-17, "Envío real con confirmación"): a mailbox connection
-- authorised with Mail.Send can send an application the user reviewed and confirmed in JobPilot.
-- Default false; only the OAuth callback (service role) sets it. Clients may read the flag.
alter table jobpilot.mail_connections add column if not exists can_send boolean not null default false;
grant select (can_send) on jobpilot.mail_connections to authenticated;
