"use server";
import { revalidatePath } from "next/cache";
import { saveSettings } from "@/lib/domain/settings";
import { settingsSchema } from "@/lib/validations/settings";
import { actionError, actionOk, actionErrorFromUnknown } from "@/lib/domain/shared/action-result";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { removeMailConnection } from "@/lib/domain/mail-connections";
export async function updateSettings(input: unknown) {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa las preferencias seleccionadas.");
  try { await saveSettings(parsed.data); revalidatePath("/", "layout"); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudieron guardar los ajustes."); }
}
export async function signOutCurrentSession() {
  await requireUserId();
  const client = await createClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return actionError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
  revalidatePath("/", "layout");
  return actionOk(null);
}
export async function disconnectMailbox(id: string) {
  try { await removeMailConnection(id); revalidatePath("/settings"); return actionOk(null); }
  catch (error) { return actionErrorFromUnknown(error, "No se pudo desconectar la cuenta."); }
}
