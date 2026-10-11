"use server";
import { revalidatePath } from "next/cache";
import { autoSyncPortfolio, savePortfolioUrl, syncPortfolio, type SyncOutcome } from "@/lib/domain/portfolio/sync";
import { actionErrorFromUnknown, actionOk, type ActionResult } from "@/lib/domain/shared/action-result";

const refresh = () => revalidatePath("/", "layout");

export async function connectPortfolio(url: string): Promise<ActionResult<SyncOutcome>> {
  try {
    await savePortfolioUrl(url);
    const outcome = await syncPortfolio({ force: true });
    refresh();
    return actionOk(outcome);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudo conectar el portfolio."); }
}

export async function syncPortfolioNow(): Promise<ActionResult<SyncOutcome>> {
  try {
    const outcome = await syncPortfolio({ force: true });
    if (outcome.status === "synced") refresh();
    return actionOk(outcome);
  } catch (error) { return actionErrorFromUnknown(error, "No se pudo sincronizar con el portfolio."); }
}

/** Fired once when the app opens; throttled and ETag-aware on the server. */
export async function autoSyncPortfolioOnOpen(): Promise<ActionResult<{ changed: boolean }>> {
  try {
    const outcome = await autoSyncPortfolio();
    if (outcome.status === "synced") refresh();
    return actionOk({ changed: outcome.status === "synced" });
  } catch (error) { return actionErrorFromUnknown(error, "Sincronización automática no disponible."); }
}
