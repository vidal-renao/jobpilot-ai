import "server-only";
import { createClient } from "@supabase/supabase-js";
import { APP_SCHEMA } from "./schema";

/** Server-only document transitions (after ownership checks) and secret-authenticated catalogue ingestion. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Server processing is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    db: { schema: APP_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
