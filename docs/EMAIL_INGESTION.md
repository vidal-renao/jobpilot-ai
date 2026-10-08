# Job alerts by email

Job alerts (jobs.ch, jobup.ch, Indeed, LinkedIn, Job-Room, Ostjob) are the primary
source of Swiss vacancies. Cost: 0. No custom domain, no third-party inbound service.

```mermaid
flowchart LR
  A[Outlook / Hotmail<br/>job alert] -- redirect rule --> B[Gmail<br/>label jobpilot-alerts]
  B -- Apps Script every 15 min --> C["POST /api/inbound/email<br/>Bearer INBOUND_EMAIL_SECRET"]
  C -- deterministic parser --> D["rpc ingest_email_jobs<br/>(service_role)"]
  D --> E[(jobpilot.jobs)]
```

## Security (approved service-role use — SECURITY.md §5)

- Endpoint requires `Authorization: Bearer $INBOUND_EMAIL_SECRET` (≥ 32 chars, constant-time compare). Fails closed if unset.
- Payload: zod-validated, ≤ 2 MB. Unknown senders → `202 ignored`, nothing written.
- Only the public vacancy listing is stored. Email bodies, recipients and subjects are **never** persisted.
- `jobpilot.inbound_messages` keeps only `message_id`, source and counts for idempotency (forced RLS, no client grants, 90-day retention).
- `ingest_email_jobs` is executable by `service_role` only and enforces a per-source canonical URL pattern.
- Email-only jobs not seen again for 21 days become `unverified`. LinkedIn pages are never fetched.

## Setup (once)

1. **Vercel**: add env var `INBOUND_EMAIL_SECRET` (e.g. `openssl rand -hex 32`) to Production, redeploy.
2. **Supabase**: apply migration `20261008210000_email_alert_ingestion`.
3. **Outlook.com and Hotmail** (each account): Settings → Mail → Rules → *Add new rule*
   - Condition *Sender address includes*: `jobs.ch`, `jobup.ch`, `indeed.com`, `indeedemail.com`, `indeedmail.com`, `jobalerts-noreply@linkedin.com`, `jobs-listings@linkedin.com`, `job-room.ch`, `arbeit.swiss`, `ostjob.ch`
   - Action: **Redirect to** your Gmail address (redirect keeps the original sender).
4. **Gmail**: create a filter `from:(jobs.ch OR jobup.ch OR indeed.com OR indeedemail.com OR indeedmail.com OR jobalerts-noreply@linkedin.com OR jobs-listings@linkedin.com OR job-room.ch OR arbeit.swiss OR ostjob.ch)` → *Apply label* `jobpilot-alerts`.
5. **Apps Script** (script.google.com → New project): paste `scripts/gmail/jobpilot-alerts.gs`,
   Project settings → Script properties → `INBOUND_EMAIL_SECRET`, then run `installTrigger` once and accept the Gmail permissions.

## Parsers

`src/lib/domain/ingestion/email.ts` maps every link (including tracking redirects) to one canonical
job URL per source; link text → title; the next short text fields → company, location, workload.
Fields that cannot be read stay `null`. Calibrate with 2–3 real alerts per source before relying on company/location.
