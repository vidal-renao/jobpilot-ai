-- Legacy global evaluations have no user/profile owner. They are retained for
-- administrative audit only; current matching is computed from owned profiles.
-- Scope: this single JobPilot table. No rows, Auth or shared policies change.
ALTER TABLE jobpilot.job_matches ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE jobpilot.job_matches FROM PUBLIC, anon, authenticated;

-- Table-level REVOKE does not remove independently granted column privileges.
DO $$
DECLARE columns_sql text;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
    INTO columns_sql
    FROM pg_attribute
    WHERE attrelid = 'jobpilot.job_matches'::regclass
      AND attnum > 0 AND NOT attisdropped;
  EXECUTE format(
    'REVOKE ALL PRIVILEGES (%s) ON TABLE jobpilot.job_matches FROM PUBLIC, anon, authenticated',
    columns_sql
  );
END $$;

DROP POLICY IF EXISTS public_read_job_matches ON jobpilot.job_matches;
DROP POLICY IF EXISTS job_matches_read_visible_jobs ON jobpilot.job_matches;

-- Defense in depth: an accidental future GRANT/permissive policy must not
-- re-expose evaluations. service_role privileges and BYPASSRLS are unchanged.
DROP POLICY IF EXISTS job_matches_client_boundary ON jobpilot.job_matches;
CREATE POLICY job_matches_client_boundary
ON jobpilot.job_matches AS RESTRICTIVE
FOR ALL TO anon, authenticated
USING (false) WITH CHECK (false);

COMMENT ON TABLE jobpilot.job_matches IS
  'Quarantined legacy global evaluations. No client access, even when the vacancy is public. Current matching uses owned profiles; service_role is server-only.';
