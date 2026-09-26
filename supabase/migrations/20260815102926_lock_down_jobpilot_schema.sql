revoke all on schema jobpilot from public;
revoke all on schema jobpilot from anon;
revoke all on schema jobpilot from authenticated;
grant usage on schema jobpilot to service_role;
comment on schema jobpilot is 'JobPilot AI isolated schema. No client role access until explicit table grants and RLS policies are deployed.';
