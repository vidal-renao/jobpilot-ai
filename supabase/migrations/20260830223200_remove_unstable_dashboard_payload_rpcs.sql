-- Remove read-model RPCs introduced during performance tuning.
-- They were fast inside PostgreSQL but proved unstable through PostgREST's
-- production schema cache. The application uses the stable direct-query path.

drop function if exists jobpilot.dashboard_payload();
drop function if exists jobpilot.jobs_payload();
drop function if exists jobpilot.applications_payload();
