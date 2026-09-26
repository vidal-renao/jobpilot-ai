# Workspace completion — 2026-09-26

The Settings, Help and CV placeholder screens are replaced with working account preferences, private account export, source references and versioned PDF CVs. Applications now support user-entered dates and private notes. No employer contact or application submission is performed.

## Data and authorization

- Settings are keyed by the authenticated user; timezone controls ingestion timestamps and sorting controls the jobs list. Freshness filters use request time rather than the last ingestion timestamp.
- Export is scoped to the session owner and paginates records and profile selections. Original document bytes remain in the existing private document workflow.
- `profile_sources` records immutable imported source text, SHA-256 and record references. The regular app may only read owned sources; trusted imports require an explicit account-scoped operation. No personal import payload is committed to Git.
- Partial work periods and course issue years are preserved as text. Unknown institution names remain null. No month/day or institution is inferred.
- CV creation copies only live master records selected by an owned professional profile into a versioned snapshot. PDF generation is server-side. Retrieval checks owner and archived state; responses are private and noncached. Authenticated clients cannot update snapshot content.
- `/profile/resumes` is canonical; `/profile/cvs` redirects for existing links. This also avoids the Vercel CLI's CVS-directory exclusion.
- New tables have forced RLS. No auth triggers, shared app schemas or service-role access expansion is introduced.

## Verification

Native PostgreSQL replay verifies the captured historical catalog, all forward migrations, existing 69-assertion career isolation tests and two-user workspace tests. Unit checks cover source selection, partial dates, real multipage PDF text, export pagination/ownership and PDF access boundaries. CI additionally replays on PostgreSQL 17.

Production browser verification and deployment identifiers are recorded in the release response, not assumed from local tests. Mailbox ingestion and AI matching are not added by this release; matching remains the existing explicit skill comparison. Follow-up dates do not schedule notifications.
