CREATE TABLE jobpilot.account_settings (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 timezone text NOT NULL DEFAULT 'Europe/Zurich' CHECK (timezone IN ('Europe/Zurich','Europe/Vienna','Europe/Madrid','Europe/London','UTC')),
 job_sort text NOT NULL DEFAULT 'recent' CHECK (job_sort IN ('recent','skills')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE jobpilot.account_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobpilot.account_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY account_settings_own ON jobpilot.account_settings FOR ALL TO authenticated
USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
GRANT SELECT, INSERT, UPDATE ON jobpilot.account_settings TO authenticated;
CREATE TRIGGER account_settings_updated BEFORE UPDATE ON jobpilot.account_settings FOR EACH ROW EXECUTE FUNCTION jobpilot.set_updated_at();

-- Preserve source date precision; never invent a month/day for a year-only CV.
ALTER TABLE jobpilot.master_work_experiences ALTER COLUMN start_date DROP NOT NULL;
ALTER TABLE jobpilot.master_work_experiences ADD COLUMN period_label text CHECK (length(period_label)<=100);
ALTER TABLE jobpilot.master_education ALTER COLUMN institution DROP NOT NULL;
ALTER TABLE jobpilot.master_certifications ADD COLUMN issue_date_label text CHECK (length(issue_date_label)<=100);

CREATE TABLE jobpilot.profile_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
 source_url text NOT NULL CHECK (length(source_url)<=2000),
 content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[a-f0-9]{64}$'),
 extracted_text text NOT NULL CHECK (length(extracted_text)<=200000),
 record_refs jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(record_refs)='object'),
 imported_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,content_sha256)
);
ALTER TABLE jobpilot.profile_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobpilot.profile_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_sources_read_own ON jobpilot.profile_sources FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
GRANT SELECT ON jobpilot.profile_sources TO authenticated;
GRANT SELECT,INSERT ON jobpilot.profile_sources TO service_role;

CREATE TABLE jobpilot.cvs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 professional_profile_id uuid NOT NULL REFERENCES jobpilot.professional_profiles(id),
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
 template_id text NOT NULL DEFAULT 'standard-v1' CHECK (template_id='standard-v1'),
 snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object' AND octet_length(snapshot::text)<=500000),
 created_at timestamptz NOT NULL DEFAULT now(),
 deleted_at timestamptz
);
ALTER TABLE jobpilot.cvs ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobpilot.cvs FORCE ROW LEVEL SECURITY;
CREATE POLICY cvs_read_own ON jobpilot.cvs FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
CREATE POLICY cvs_insert_own ON jobpilot.cvs FOR INSERT TO authenticated WITH CHECK (
 user_id=(SELECT auth.uid()) AND EXISTS (SELECT 1 FROM jobpilot.professional_profiles p
 WHERE p.id=professional_profile_id AND p.user_id=(SELECT auth.uid()) AND p.deleted_at IS NULL));
CREATE POLICY cvs_update_own ON jobpilot.cvs FOR UPDATE TO authenticated USING (user_id=(SELECT auth.uid())) WITH CHECK(user_id=(SELECT auth.uid()));
GRANT SELECT,INSERT ON jobpilot.cvs TO authenticated;
GRANT UPDATE(deleted_at) ON jobpilot.cvs TO authenticated;
CREATE INDEX cvs_user_created ON jobpilot.cvs(user_id,created_at DESC);
CREATE INDEX cvs_profile ON jobpilot.cvs(professional_profile_id);
CREATE INDEX profile_sources_user ON jobpilot.profile_sources(user_id);
