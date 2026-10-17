import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";

export interface MailConnection { id: string; account_email: string; status: "active" | "revoked"; last_error: string | null; last_synced_at: string | null; can_send: boolean }

/** Status columns only — the encrypted token column is not even selectable by clients (column grant). */
export async function listMailConnections(): Promise<MailConnection[]> {
  await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("mail_connections").select("id,account_email,status,last_error,last_synced_at,can_send").order("created_at");
  if (error) throw new DomainError("No se pudieron cargar las cuentas de correo.");
  return (data ?? []) as MailConnection[];
}

export async function removeMailConnection(id: string) {
  await requireUserId();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new DomainError("Conexión no válida.", "validation_failed");
  const client = await createClient();
  const { error } = await client.from("mail_connections").delete().eq("id", id);
  if (error) throw new DomainError("No se pudo desconectar la cuenta.");
}
