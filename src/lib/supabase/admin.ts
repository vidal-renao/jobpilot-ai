import "server-only";
import { createClient } from "@supabase/supabase-js";
import { APP_SCHEMA } from "./schema";

/** Only trusted document state transitions use this client, after session ownership checks. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Document processing is not configured");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    db: { schema: APP_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
