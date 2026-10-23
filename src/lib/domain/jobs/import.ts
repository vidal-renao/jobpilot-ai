import "server-only";
import { lookup } from "node:dns/promises";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { boundedText } from "@/lib/domain/ingestion/feed";
import { contactFromPosting } from "@/lib/domain/applications/letter";
import { draftFromPostingText, MAX_POSTING_TEXT } from "./posting-text";
import { canonicalPortalUrl, emptyDraft, extractJobDraft, isPortalSearchWithoutJob, isPrivateAddress, jobDraftSchema, parseJobUrl, type JobDraft } from "./link-import";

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

/** A vacancy already visible to the user (alerts, catalogue or a previous import) with the same canonical link. */
async function findExistingJob(canonicalUrl: string, externalId: string | null): Promise<JobDraft | null> {
  const client = await createClient();
  let query = client.from("jobs").select("id,position,location,company_address,workload,key_skills,description_summary,date_posted,company_id,verified_url").eq("status", "active");
  // Portal ids identify the vacancy whatever language or slug the stored link uses.
  query = externalId ? query.ilike("verified_url", `%${externalId.replace(/[%_]/g, "")}%`) : query.eq("verified_url", canonicalUrl);
  const { data } = await query.limit(1).maybeSingle();
  if (!data) return null;
  const { data: company } = await client.from("companies").select("name").eq("id", data.company_id).maybeSingle();
  return {
    url: (data.verified_url as string) ?? canonicalUrl, existingJobId: data.id as string,
    title: data.position as string, company: (company?.name as string) ?? "", location: (data.location as string) ?? "",
    companyAddress: (data.company_address as string | null) ?? null,
    workload: (data.workload as string | null) ?? null, datePosted: (data.date_posted as string | null) ?? null,
    summary: (data.description_summary as string | null) ?? null, skills: (data.key_skills as string[] | null) ?? [],
    contact: contactFromPosting(data.description_summary as string | null), quality: "structured",
  };
}

/**
 * Reads a job page from any portal and returns an editable draft. Search-result links are reduced to
 * the selected vacancy; vacancies already in JobPilot are reused. Never throws for unreadable pages
 * (login walls, blocked bots): the user then completes the draft by hand.
 */
export async function previewJobFromUrl(input: string): Promise<JobDraft> {
  await requireUserId();
  let url: URL;
  try { url = parseJobUrl(input); } catch { throw new DomainError("El enlace debe ser una dirección https pública.", "validation_failed"); }
  if (isPortalSearchWithoutJob(url.toString())) throw new DomainError("Ese enlace es una lista de resultados. Abre la oferta que te interesa y copia ese enlace.", "validation_failed");
  const portal = canonicalPortalUrl(url.toString());
  const target = portal ? parseJobUrl(portal.url) : url;
  const existing = await findExistingJob(target.toString(), portal?.externalId ?? null).catch(() => null);
  if (existing) return existing;
  try {
    const { html, finalUrl } = await fetchPage(target);
    const draft = extractJobDraft(html, portal ? target.toString() : finalUrl);
    return draft.quality === "none" ? emptyDraft(target.toString()) : draft;
  } catch {
    return emptyDraft(target.toString());
  }
}

/**
 * Draft from the text of a job page the user copied (for portals that block automatic reading).
 * If the text carries a known vacancy link already in JobPilot, that job is reused.
 */
export async function previewJobFromText(input: string): Promise<JobDraft> {
  await requireUserId();
  const text = typeof input === "string" ? input.trim() : "";
  if (text.length < 30) throw new DomainError("Pega el texto completo de la oferta (título, empresa y descripción).", "validation_failed");
  const draft = draftFromPostingText(text.slice(0, MAX_POSTING_TEXT));
  if (draft.url) {
    const portal = canonicalPortalUrl(draft.url);
    const existing = await findExistingJob(draft.url, portal?.externalId ?? null).catch(() => null);
    if (existing) return { ...existing, contact: existing.contact ?? draft.contact };
  }
  return draft;
}

export interface SavedJob { jobId: string }

/** Persists the confirmed draft as a private job (RPC derives the owner from the session). */
export async function saveUserJob(input: unknown): Promise<SavedJob> {
  const parsed = jobDraftSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("Revisa los datos: el puesto es obligatorio y el enlace debe ser https.", "validation_failed");
  await requireUserId();
  const client = await createClient();
  if (parsed.data.existingJobId) {
    // Reuse the vacancy already in JobPilot; RLS guarantees it is visible to this user.
    const { data: job } = await client.from("jobs").select("id").eq("id", parsed.data.existingJobId).maybeSingle();
    if (job) return { jobId: job.id as string };
  }
  // The contact belongs to the application package, not to the job row.
  const { existingJobId: _ignored, contact: _contact, ...payload } = parsed.data;
  void _ignored; void _contact;
  const { data, error } = await client.rpc("import_user_job", { p_job: payload });
  if (error || !data) {
    if (error?.message.includes("Daily import limit")) throw new DomainError("Has alcanzado el límite diario de ofertas añadidas.", "validation_failed");
    throw new DomainError("No se pudo guardar la oferta.");
  }
  return { jobId: data as string };
}

const STATUS = ["applied", "interview", "rejected", "offer"] as const;

/** Registers an application made outside JobPilot (status + date chosen by the user). */
export async function recordExternalApplication(jobId: string, input: { status: string; applicationDate: string | null }) {
  const status = STATUS.find((value) => value === input.status);
  if (!status) throw new DomainError("Estado no válido.", "validation_failed");
  if (input.applicationDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.applicationDate)) throw new DomainError("Fecha no válida.", "validation_failed");
  const userId = await requireUserId();
  const client = await createClient();
  const { error } = await client.from("applications").upsert(
    { user_id: userId, job_id: jobId, status, application_date: input.applicationDate, updated_at: new Date().toISOString() },
    { onConflict: "user_id,job_id" });
  if (error) throw new DomainError("La oferta se guardó, pero no se pudo registrar la candidatura.");
}
