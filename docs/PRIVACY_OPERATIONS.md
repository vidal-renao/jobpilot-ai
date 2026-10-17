# Privacy operations — 2026-10-17

Owner decision: requests to remove data are handled manually within 30 days.
This is a response/handling commitment, not evidence of automated deletion or
an approved backup/log retention schedule. No data has been deleted by this task.

Contact: Vidal Reñao Lopelo, vidalrenao.lab@outlook.com.

1. Record receipt date, scope and the 30-day deadline in a restricted case record.
2. Verify ownership through the existing signed-in account or an agreed safe
   channel. Never request a password or collect identity documents by default.
3. Clarify JobPilot-only data versus the shared Auth identity. Never delete the
   shared identity as a shortcut; other applications may depend on it.
4. Inventory owned JobPilot records, document objects, integrations and applicable
   backups. Offer the existing export; investigate any omitted requested data.
5. Prepare a narrowly scoped deletion plan. Destructive execution still requires
   the applicable approval; do not add a production purge script blindly.
6. Revoke relevant integrations, execute authorized deletion, verify the result
   and report any specific legal/technical exception within the agreed deadline.
7. Track residual backups separately; if restored, reapply authorized deletion.
   Do not promise a backup lifetime before checking actual platform settings.

## Publication gates

Public routes `/about`, `/privacy`, `/terms` describe the current beta service and
the owner-approved 30-day manual request handling. Provider references are
linked; no claim of Swiss-only processing, comprehensive legal certification,
automated purge or a verified backup-retention period is made. General-availability
readiness remains distinct from enabling identity-only Google sign-in. The
provider-contract/transfer assessment and backup/log retention audit remain open.

Sources reviewed: actual settings export, shared Auth, Microsoft Graph integration,
ntfy count-only digest, SSR cookies, external Google Fonts and current SQL design.
The user-requested Google scopes are `openid email profile`, no Gmail/Drive.

References:
- https://www.edoeb.admin.ch/en/duty-to-provide-information
- https://developers.google.com/identity/protocols/oauth2/policies
- https://supabase.com/legal/customer-resources/subprocessor-list
- https://vercel.com/legal/privacy-notice
- https://docs.ntfy.sh/privacy/
