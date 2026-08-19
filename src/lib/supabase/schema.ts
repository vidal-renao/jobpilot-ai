/**
 * Dedicated Postgres schema for JobPilot AI's own tables (never "public" —
 * this Supabase project is shared with other apps). See docs/ARCHITECTURE.md §8
 * and docs/DATABASE.md. Not a secret; safe to read from NEXT_PUBLIC_*.
 */
export const APP_SCHEMA =
  process.env.NEXT_PUBLIC_SUPABASE_DB_SCHEMA ?? "jobpilot";
