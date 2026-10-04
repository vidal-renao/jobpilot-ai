-- Reproduce the relevant live drift only, never other apps' migration statements.
-- Applied by the disposable runner immediately before the corrective migration.
DO $$ BEGIN
  IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN
    RAISE EXCEPTION 'Local runner required';
  END IF;
END $$;
GRANT SELECT ON jobpilot.job_matches TO anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON jobpilot.job_matches TO service_role;
CREATE POLICY job_matches_read_visible_jobs ON jobpilot.job_matches
FOR SELECT TO anon,authenticated USING (
  EXISTS(SELECT 1 FROM jobpilot.jobs j WHERE j.id=job_matches.job_id)
);
-- Additional adversarial case: a separate column grant must also be revoked.
GRANT SELECT(why_match) ON jobpilot.job_matches TO PUBLIC;
