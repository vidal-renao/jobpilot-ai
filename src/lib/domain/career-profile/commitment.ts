import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ensureProfileRow, requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";

/** What the user states about how they want to work; used only by the deterministic cover letter. */
export interface WorkCommitment {
  seeksPermanent: boolean;
  openToTravel: boolean;
  openToRelocation: boolean;
  openToOnCall: boolean;
  flexibleHours: boolean;
  /** One of the user's own languages that they use every day and keep improving. */
  dailyLanguageId: string | null;
}

export const EMPTY_COMMITMENT: WorkCommitment = { seeksPermanent: false, openToTravel: false, openToRelocation: false, openToOnCall: false, flexibleHours: false, dailyLanguageId: null };

export const workCommitmentSchema = z.object({
  seeksPermanent: z.boolean(),
  openToTravel: z.boolean(),
  openToRelocation: z.boolean(),
  openToOnCall: z.boolean(),
  flexibleHours: z.boolean(),
  dailyLanguageId: z.uuid().nullable(),
});

const COLUMNS = "seeks_permanent,open_to_travel,open_to_relocation,open_to_on_call,flexible_hours,daily_language_id";
type Row = { seeks_permanent: boolean; open_to_travel: boolean; open_to_relocation: boolean; open_to_on_call: boolean; flexible_hours: boolean; daily_language_id: string | null };
const fromRow = (row: Row): WorkCommitment => ({
  seeksPermanent: row.seeks_permanent, openToTravel: row.open_to_travel, openToRelocation: row.open_to_relocation,
  openToOnCall: row.open_to_on_call, flexibleHours: row.flexible_hours, dailyLanguageId: row.daily_language_id,
});

export async function getWorkCommitment(): Promise<WorkCommitment> {
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("master_personal_info").select(COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) throw new DomainError("No se pudo cargar tu disponibilidad.");
  return data ? fromRow(data as Row) : EMPTY_COMMITMENT;
}

export async function saveWorkCommitment(input: unknown): Promise<WorkCommitment> {
  const parsed = workCommitmentSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("Revisa los datos de disponibilidad.", "validation_failed");
  const userId = await requireUserId();
  await ensureProfileRow(userId);
  const client = await createClient();
  const value = parsed.data;
  const { data, error } = await client.from("master_personal_info").upsert({
    user_id: userId,
    seeks_permanent: value.seeksPermanent, open_to_travel: value.openToTravel, open_to_relocation: value.openToRelocation,
    open_to_on_call: value.openToOnCall, flexible_hours: value.flexibleHours, daily_language_id: value.dailyLanguageId,
  }, { onConflict: "user_id" }).select(COLUMNS).single();
  if (error) throw new DomainError(error.message.includes("Invalid daily language") ? "Elige uno de tus idiomas." : "No se pudo guardar tu disponibilidad.", "validation_failed");
  return fromRow(data as Row);
}

export type CommitmentFlags = Omit<WorkCommitment, "dailyLanguageId">;

/**
 * Portfolio sync: the portfolio is the single place where the user states how they want to work, so its
 * flags overwrite the stored ones (the daily language stays the user's in-app choice). Runs as the user (RLS).
 */
export async function applyPortfolioCommitment(flags: CommitmentFlags): Promise<void> {
  const userId = await requireUserId();
  await ensureProfileRow(userId);
  const client = await createClient();
  const { error } = await client.from("master_personal_info").upsert({
    user_id: userId,
    seeks_permanent: flags.seeksPermanent, open_to_travel: flags.openToTravel, open_to_relocation: flags.openToRelocation,
    open_to_on_call: flags.openToOnCall, flexible_hours: flags.flexibleHours,
  }, { onConflict: "user_id" });
  if (error) throw new DomainError("No se pudo sincronizar tu disponibilidad.");
}
