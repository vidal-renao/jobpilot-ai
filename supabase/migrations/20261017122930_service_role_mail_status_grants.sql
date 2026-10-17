-- Fix: the scheduled mail-status scan and the daily phone notifications (approved service-role
-- use, 2026-10-14) never ran in production because service_role had no privileges on the tables
-- they read/write ("permission denied for table applications"). Grants are the minimum those two
-- server-only jobs use; clients' RLS/grants are unchanged.
grant select, update (status, application_date, follow_up_date, updated_at) on jobpilot.applications to service_role;
grant insert on jobpilot.notes to service_role;
grant select, insert on jobpilot.application_mail_events to service_role;
grant select, update (notified_at) on jobpilot.account_settings to service_role;
