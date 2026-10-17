# JobPilot AI — project memory

Read `AGENTS.md` and `docs/PROJECT_STATUS.md` first. This file is a short durable
index, not a substitute for current source or live platform evidence.

- Repository: `vidal-renao/jobpilot-ai`; `main` deploys to Vercel production.
- Supabase is shared. Application objects belong to `jobpilot`; table prefixes
  do not isolate Supabase Auth identities or passwords.
- Preserve user-owned career facts, private email-derived jobs and RLS.
- No secrets, mailbox contents, candidate documents or credentials in memory.
- Offline SQL verification uses its own loopback PostgreSQL cluster and synthetic
  identities. Never run the fixtures on the shared project.
- Stabilization baseline and limitations: `docs/STABILIZATION_2026-10-17.md`.
- Auth work from PR #16 was integrated through PR #41 on 17 October. GitHub
  provider activation is still pending the owner's GitHub security confirmation;
  public feature flags remain off until it is configured and verified.
- Report actual checks and deployed SHA; distinguish proposed from verified work.

Update the dated status document after each release and keep this index concise.
