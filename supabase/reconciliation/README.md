# Offline reconstruction evidence

Captured 2026-09-26 through read-only catalog and migration-ledger queries.
See `docs/DATABASE_RECONCILIATION.md` for scope, results and remaining blockers.

- `applied-history.json`: exact applied statements for 14 JobPilot migrations.
- `live-catalog.json`: expected catalog, no application rows or credentials.
- `catalog.sql`: read-only query used by the replay comparator.
- `file-map.json`: old repository filenames mapped to applied versions. An
  `exactTextEqual: false` can reflect comments/formatting, not necessarily DDL.
- `bootstrap.sql`: local-only substitutes for managed Auth/Storage dependencies.

Never apply the bootstrap to Supabase or use these fixtures as a deployment tool.
The historical SQL preserves known defects so they can be reproduced and fixed
in separate forward migrations, not concealed by changing the baseline.
