BEGIN;
DO $$ BEGIN IF current_setting('application_name') <> 'jobpilot-local-reconciliation' THEN RAISE EXCEPTION 'Local runner required'; END IF; END $$;
INSERT INTO auth.users VALUES ('a0000000-0000-4000-8000-00000000000a'),('b0000000-0000-4000-8000-00000000000b') ON CONFLICT DO NOTHING;
SET LOCAL ROLE service_role;
INSERT INTO jobpilot.mail_connections(user_id,account_email,refresh_token_enc) VALUES
 ('a0000000-0000-4000-8000-00000000000a','a@hotmail.com','v1.aaaaaaaaaaaaaaaaaaaaaaaa'),
 ('b0000000-0000-4000-8000-00000000000b','b@outlook.com','v1.bbbbbbbbbbbbbbbbbbbbbbbb');
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"a0000000-0000-4000-8000-00000000000a"}',true);
DO $$ DECLARE n integer; BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='jobpilot.mail_connections'::regclass AND relrowsecurity AND relforcerowsecurity) THEN RAISE EXCEPTION 'RLS not forced'; END IF;
 SELECT count(*) INTO n FROM jobpilot.mail_connections; IF n<>1 THEN RAISE EXCEPTION 'Owner must see exactly own connection, saw %', n; END IF;
 IF (SELECT account_email FROM jobpilot.mail_connections)<>'a@hotmail.com' THEN RAISE EXCEPTION 'Wrong row visible'; END IF;
 BEGIN PERFORM refresh_token_enc FROM jobpilot.mail_connections; RAISE EXCEPTION 'Token column readable'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO jobpilot.mail_connections(user_id,account_email,refresh_token_enc) VALUES ('a0000000-0000-4000-8000-00000000000a','x@hotmail.com','v1.xxxxxxxxxxxxxxxxxxxxxxxx'); RAISE EXCEPTION 'Client insert allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE jobpilot.mail_connections SET status='active'; RAISE EXCEPTION 'Client update allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 DELETE FROM jobpilot.mail_connections WHERE account_email='b@outlook.com'; GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'Cross-tenant delete'; END IF;
 DELETE FROM jobpilot.mail_connections WHERE account_email='a@hotmail.com'; GET DIAGNOSTICS n = ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'Owner cannot disconnect'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM 1 FROM jobpilot.mail_connections; RAISE EXCEPTION 'Anon access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
DO $$ BEGIN IF (SELECT count(*) FROM jobpilot.mail_connections)<>1 THEN RAISE EXCEPTION 'Other tenant row must survive'; END IF; END $$;
SELECT 'PASS mail_connections: forced RLS, owner-only status columns, token column hidden, no client writes, owner disconnect';
ROLLBACK;
