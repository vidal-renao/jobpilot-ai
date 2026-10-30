# Job alerts by email

## Primary channel: direct Outlook/Hotmail connection (Microsoft Graph)

Settings → *Conectar Outlook / Hotmail* → Microsoft consent (read-only `Mail.Read`) → done.
The daily cron (`/api/cron/jobs`, 05:00 UTC) refreshes each connection's token, reads messages
received since the last cursor, keeps only recognised alert senders and ingests them through the same
deterministic parsers and `ingest_email_jobs` RPC below. Other mail is read in memory and discarded.

```mermaid
flowchart LR
  U[User: Conectar Outlook] -->|OAuth code + PKCE| CB[/api/integrations/microsoft/callback/]
  CB -->|AES-256-GCM refresh token| MC[(jobpilot.mail_connections)]
  CRON[Vercel cron 05:00 UTC] --> SYNC[syncMailConnections]
  MC --> SYNC -->|Graph /me/messages since cursor| P[detectSource + parseAlertEmail]
  P --> RPC[(ingest_email_jobs)]
```

**One-time setup (Entra ID, free, no M365 licence):** portal.azure.com → Microsoft Entra ID → App registrations → New:
account type *Personal Microsoft accounts only*; Redirect URI *Web* `https://jobpilot-ai-lake.vercel.app/api/integrations/microsoft/callback`;
API permissions → Microsoft Graph → Delegated: `offline_access`, `openid`, `email`, `User.Read`, `Mail.Read`;
Certificates & secrets → new client secret. Vercel env: `MS_GRAPH_CLIENT_ID`, `MS_GRAPH_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL`.

## Secondary channel: forwarded alerts (Gmail Apps Script)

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
- **Email-derived jobs are private to their owner** (`jobs.owner_user_id`, RLS): they reveal a personal job search, so anon and other users never see them. Graph sync uses the connection's `user_id`; the forwarding endpoint uses `INBOUND_EMAIL_OWNER_ID` (503 if unset). Fingerprint = `email:<owner>:<source>:<externalId>`.
- Malformed items inside an alert are skipped (counted in `search_runs.metadata.skipped`), never fatal for the whole alert.
- Each mailbox sync takes a 5-minute lease (`mail_connections.sync_lease_until`): cron and «Leer ahora» never run concurrently on the same mailbox.
- Only the vacancy listing is stored. Email bodies, recipients and subjects are **never** persisted.
- `jobpilot.inbound_messages` keeps only owner, `message_id`, source and counts for idempotency (PK per owner) (forced RLS, no client grants, 90-day retention).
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

## Private candidate replies (2026-10-30)
Migration 20261030215437 adds opt-in mail_content_enabled (default false), content_scan_since, bounded message metadata/plain text and record_application_mail_event. The existing Microsoft sync endpoint and daily job are reused. /responses refreshes every five minutes only while visible; there are no Microsoft push subscriptions. Existing connected Outlook/Hotmail accounts are read through Graph with the existing read scope.
The initial text scan reads at most 3,000 newest headers over 120 days and fetches at most 80 candidate bodies per account; incremental sync retains existing bounds. Only registered applications with a clear employer/role match are imported. Quoted replies are excluded from classification. Ambiguous matches leave status unchanged. Missing mail and unusual phrasing remain possible: always expose the original mailbox.
The service-only SECURITY INVOKER RPC checks active mailbox ownership and locks the user's application. Event insert, note and state update are transactional and idempotent. Older events cannot override a newer event; terminal offer/rejected states are retained. A legacy event can acquire text after opt-in without repeating notes. Copying can be disabled without deleting prior records. No attachments or full mailbox archive is copied. Text is escaped by React, capped at 12,000 characters and never rendered as HTML. Trusted original links are restricted to Microsoft Outlook hosts. No employer reply is sent automatically.

Live mailbox validation exposed legacy false associations from the generic Swiss token and .swiss TLD. Swiss is now excluded as a company token. An explicit employer identity in the body can support a match. Historical events are rechecked before being presented as confirmed; unknown or inconsistent links are labelled for review and excluded from confirmed counters. The owner can explicitly correct an event link/type via review_application_mail_event; this does not silently alter application state. An idempotent 120-day re-scan is available through the existing sync endpoint.
