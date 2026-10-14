import "server-only";
import { lookup } from "node:dns/promises";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { boundedText } from "@/lib/domain/ingestion/feed";
import { emptyDraft, extractJobDraft, isPrivateAddress, jobDraftSchema, parseJobUrl, type JobDraft } from "./link-import";

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

/** Resolves the host and refuses any non-public address (SSRF guard), on every redirect hop. */
async function assertPublicHost(url: URL) {
  const addresses = await lookup(url.hostname, { all: true }).catch(() => { throw new Error("HOST_NOT_FOUND"); });
  if (!addresses.length || addresses.some((entry) => isPrivateAddress(entry.address))) throw new Error("HOST_NOT_ALLOWED");
}

async function fetchPage(start: URL): Promise<{ html: string; finalUrl: string }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url);
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "text/html,application/xhtml+xml", "accept-language": "de-CH,de;q=0.9,en;q=0.8", "user-agent": "Mozilla/5.0 (compatible; JobPilotLinkImport/1.0)" },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("BAD_REDIRECT");
      url = parseJobUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) { await response.body?.cancel(); throw new Error(`HTTP_${response.status}`); }
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("html")) { await response.body?.cancel(); throw new Error("NOT_HTML"); }
    return { html: await boundedText(response, MAX_BYTES), finalUrl: url.toString() };
  }
  throw new Error("TOO_MANY_REDIRECTS");
}

/**
 * Reads a job page from any portal and returns an editable draft. Never throws for unreadable pages
 * (login walls, blocked bots): the user then completes the draft by hand.
 */
export async function previewJobFromUrl(input: string): Promise<JobDraft> {
  await requireUserId();
  let url: URL;
  try { url = parseJobUrl(input); } catch { throw new DomainError("El enlace debe ser una dirección https pública."); }
  try {
    const { html, finalUrl } = await fetchPage(url);
    const draft = extractJobDraft(html, finalUrl);
    return draft.quality === "none" ? { ...emptyDraft(url.toString()) } : draft;
  } catch {
    return emptyDraft(url.toString());
  }
}

export interface SavedJob { jobId: string }

/** Persists the confirmed draft as a private job (RPC derives the owner from the session). */
export async function saveUserJob(input: unknown): Promise<SavedJob> {
  const parsed = jobDraftSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("Revisa los datos: el puesto es obligatorio y el enlace debe ser https.");
  await requireUserId();
  const client = await createClient();
  const { data, error } = await client.rpc("import_user_job", { p_job: parsed.data });
  if (error || !data) {
    if (error?.message.includes("Daily import limit")) throw new DomainError("Has alcanzado el límite diario de ofertas añadidas.");
    throw new DomainError("No se pudo guardar la oferta.");
  }
  return { jobId: data as string };
}

const STATUS = ["applied", "interview", "rejected", "offer"] as const;

/** Registers an application made outside JobPilot (status + date chosen by the user). */
export async function recordExternalApplication(jobId: string, input: { status: string; applicationDate: string | null }) {
  const status = STATUS.find((value) => value === input.status);
  if (!status) throw new DomainError("Estado no válido.");
  if (input.applicationDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.applicationDate)) throw new DomainError("Fecha no válida.");
  const userId = await requireUserId();
  const client = await createClient();
  const { error } = await client.from("applications").upsert(
    { user_id: userId, job_id: jobId, status, application_date: input.applicationDate, updated_at: new Date().toISOString() },
    { onConflict: "user_id,job_id" });
  if (error) throw new DomainError("La oferta se guardó, pero no se pudo registrar la candidatura.");
}
