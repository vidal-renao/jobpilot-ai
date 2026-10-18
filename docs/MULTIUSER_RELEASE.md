# Multiuser release — 2026-09-26

## Scope and authorization

Vidal requested multiuser implementation and deployment to GitHub, Supabase and Vercel. He separately approved storing the shared Supabase service-role key as a server-only Vercel secret after the automatic approval review identified its cross-application scope. The only admin client constructor is `src/lib/supabase/admin.ts`; only the document domain uses it, after deriving the session and checking document ownership under RLS. No browser bundle or Git file contains the key.

## Behavior

- The dashboard layout verifies the session. Its profile selector lists only owned, non-deleted professional profiles and displays the account's initials. The selection cookie is an untrusted preference: every request resolves it against owned profiles. No shared user cache is used.
- Matching is computed per request from the selected profile's included references to owned, non-deleted master skills. Version 1 measures literal, case-normalized skill coverage, with a count, gaps and master-row references. It does not infer aliases, experience, languages, employability or hiring probability. No skill evidence or no job requirements means no score. No personal score is persisted. *Update 2026-10-18 (v3, `docs/MATCHING.md`): all owned profiles are evaluated, grouped profile labels such as "DNS/DHCP" count as the skills they name, and postings with fewer than three listed skills show «Por verificar» instead of a score.*
- All 68 legacy global matches are retained, with anonymous/authenticated read access revoked. They are not assigned to an arbitrary user.
- Favorites, applications, notes, master facts and profile junctions remain protected by RLS. Application history can read its expired vacancy; changing status no longer fabricates an application date.
- Document metadata inserts use only the six permitted client columns. The server validates PDF structure (5 MiB, up to 100 pages), uploads immutable bytes using the session and finalizes state using the trusted client. Extraction first checks ownership, claims the document atomically and downloads with the user's storage permissions. Extracted text is not a master fact and never automatically becomes an AI suggestion or approved fact.
- Restrictive policies affect only `jobpilot-documents`; they prevent replacement/deletion of document bytes, unregistered uploads and reads of soft-deleted documents even if other apps have permissive storage policies. The existing private bucket is retained. No other app's bucket or policy is removed.
- Users can review AI suggestions but cannot forge their provider, model, proposed value or source. A source document must have the same owner. Approved status requires the actual owner as reviewer. Master rows claiming AI provenance require an approved, owned suggestion targeting the matching table.
- Only aggregate ingestion health columns are exposed; raw run metadata and source notes remain unavailable to clients.
- Next.js and its ESLint configuration are updated to 16.3.6; vulnerable transitive packages are updated.

## Verification

The local database runner first replays and compares the 14 historical migrations against the captured live catalog, runs historical characterization tests, applies forward migrations, then runs the 69 ownership assertions again plus the new workflow/storage/AI tests. It uses a disposable loopback PostgreSQL cluster, never the shared production project. CI repeats this on PostgreSQL 17.

Unit tests cover session-scoped profile resolution, excluded/deleted master skill filtering, deterministic matching, denial before privileged document processing, and actual PDF parsing. Lint, TypeScript, production build and npm audit are required before publication. The first restricted-network build could not fetch Google Fonts; rerunning with network access completed successfully.

## Limits and operations

Local PostgreSQL tests verify real grants, foreign keys and RLS with synthetic identities, not Supabase Auth or Storage HTTP internals. Authenticated browser E2E with two real Supabase accounts is not asserted. Do not create test users/data in the shared production project. No mailbox worker, AI generation, OCR, malware scanner, notification delivery or application submission is added by this release.

Apply only the new forward migration to the shared project; the restored 14 files represent already-applied history. Never run a blind `db push`, replay or migration repair against this shared project. Supabase's migration tool assigns the remote version; reconcile the new local filename with the ledger after applying it. Never roll back to public global scores. If application rollback is necessary, keep the security migration and restore the last compatible application release.

The Vercel production secret has broad project privileges. Limit Vercel administrative access; a dedicated Supabase project or narrowly scoped processing credential remains the longer-term way to reduce its blast radius. No secrets or user data should be logged.
