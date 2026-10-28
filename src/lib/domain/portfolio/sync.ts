import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { applyPortfolioCommitment } from "@/lib/domain/career-profile/commitment";
import { DomainError } from "@/lib/domain/shared/errors";
import { careerProfileSchema, portfolioUrlSchema, type CareerProfile } from "@/lib/validations/portfolio";
import { buildSyncPlan, retiredPortfolioSkills, type CurrentState, type SyncPlan, type SyncReport } from "./plan";

const MAX_BYTES = 1_000_000;
const AUTO_SYNC_INTERVAL_MS = 30 * 60 * 1000;

export interface PortfolioLink {
  source_url: string; content_hash: string | null; last_checked_at: string | null; last_synced_at: string | null;
  last_error: string | null; last_report: SyncReport | null;
}

export async function getPortfolioLink(): Promise<PortfolioLink | null> {
  const userId = await requireUserId();
  const client = await createClient();
  const { data, error } = await client.from("portfolio_links")
    .select("source_url,content_hash,last_checked_at,last_synced_at,last_error,last_report").eq("user_id", userId).maybeSingle();
  if (error) throw new DomainError("No se pudo leer la conexión con el portfolio.");
  return data as PortfolioLink | null;
}

export async function savePortfolioUrl(raw: string) {
  const userId = await requireUserId();
  const url = new URL(portfolioUrlSchema.parse(raw)).toString();
  const client = await createClient();
  const { error } = await client.from("portfolio_links").upsert({ user_id: userId, source_url: url }, { onConflict: "user_id" });
  if (error) throw new DomainError("No se pudo guardar la URL del portfolio.");
  return url;
}

/** Outbound fetch of a user-configured URL: https only, no redirects, bounded time and size. */
async function fetchCareerProfile(url: string, etag: string | null): Promise<CareerProfile | "not_modified"> {
  portfolioUrlSchema.parse(url);
  const response = await fetch(url, {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { accept: "application/json", ...(etag ? { "if-none-match": `"${etag}"` } : {}) },
  }).catch(() => { throw new DomainError("No se pudo conectar con el portfolio.", "validation_failed"); });
  if (response.status === 304) return "not_modified";
  if (!response.ok) throw new DomainError(`El portfolio respondió ${response.status}.`, "validation_failed");
  if (!(response.headers.get("content-type") ?? "").includes("application/json")) throw new DomainError("La URL no devuelve un perfil JSON.", "validation_failed");
  const body = await response.text();
  if (body.length > MAX_BYTES) throw new DomainError("El perfil del portfolio es demasiado grande.", "validation_failed");
  let json: unknown;
  try { json = JSON.parse(body); } catch { throw new DomainError("El portfolio devolvió JSON no válido.", "validation_failed"); }
  const parsed = careerProfileSchema.safeParse(json);
  if (!parsed.success) throw new DomainError("El formato del perfil del portfolio no es compatible (schema v1).", "validation_failed");
  return parsed.data;
}

async function loadState(userId: string): Promise<CurrentState> {
  const client = await createClient();
  const keyCols = "id,external_key,external_hash,created_at,updated_at,deleted_at";
  const [work, education, certifications, languages, profiles, skills] = await Promise.all([
    client.from("master_work_experiences").select(`${keyCols},company,title,location,period_label,start_date,end_date,description,achievements`).eq("user_id", userId),
    client.from("master_education").select(`${keyCols},institution,degree,field_of_study,start_date,end_date,description`).eq("user_id", userId),
    client.from("master_certifications").select(`${keyCols},name,issuing_organization,issue_date,issue_date_label`).eq("user_id", userId),
    client.from("master_languages").select(`${keyCols},language_name,proficiency`).eq("user_id", userId),
    client.from("professional_profiles").select(`${keyCols},name,target_role,summary`).eq("user_id", userId).is("deleted_at", null).order("created_at"),
    client.from("master_skills").select("id,normalized_name").eq("user_id", userId).is("deleted_at", null),
  ]);
  if ([work, education, certifications, languages, profiles, skills].some((result) => result.error)) throw new DomainError("No se pudo leer tu perfil.");
  const asArray = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
  return {
    work: (work.data ?? []).map((row) => ({ ...row, achievements: asArray(row.achievements) })),
    education: education.data ?? [], certifications: certifications.data ?? [], languages: languages.data ?? [],
    profiles: profiles.data ?? [], skills: skills.data ?? [],
  } as CurrentState;
}

async function recordFailure(userId: string, message: string) {
  const client = await createClient();
  await client.from("portfolio_links").update({ last_error: message.slice(0, 100), last_checked_at: new Date().toISOString() }).eq("user_id", userId);
}

/** Skills the sync created that the portfolio no longer lists are switched off in the mapped profiles (RLS-scoped). */
async function switchOffRetiredSkills(userId: string, plan: SyncPlan) {
  const client = await createClient();
  const { data, error } = await client.from("master_skills").select("id,display_name").eq("user_id", userId).eq("source", "portfolio_sync").is("deleted_at", null);
  if (error) throw new DomainError("No se pudieron revisar las habilidades del portfolio.");
  const names = new Map((data ?? []).map((row) => [row.id as string, row.display_name as string]));
  const retired = retiredPortfolioSkills(plan, [...names.keys()]);
  const byProfile = new Map<string, string[]>();
  retired.forEach(({ profile_id, master_id }) => byProfile.set(profile_id, [...(byProfile.get(profile_id) ?? []), master_id]));
  for (const [profileId, ids] of byProfile) {
    const { data: off, error: updateError } = await client.from("pp_skills").update({ include: false })
      .eq("professional_profile_id", profileId).in("master_skill_id", ids).eq("include", true).select("master_skill_id");
    if (updateError) throw new DomainError("No se pudieron actualizar las habilidades del perfil.");
    (off ?? []).forEach((row) => plan.link.report.removed.push({ kind: "Habilidad", label: names.get(row.master_skill_id as string) ?? "" }));
  }
  if (plan.link.report.removed.some((item) => item.kind === "Habilidad")) {
    await client.from("portfolio_links").update({ last_report: plan.link.report }).eq("user_id", userId);
  }
}

export type SyncOutcome = { status: "not_configured" } | { status: "unchanged" } | { status: "synced"; report: SyncReport };

/** Pull the portfolio and apply the plan atomically as the session user (RLS, security-invoker RPC). */
export async function syncPortfolio(options: { force?: boolean } = {}): Promise<SyncOutcome> {
  const userId = await requireUserId();
  const link = await getPortfolioLink();
  if (!link) return { status: "not_configured" };
  const client = await createClient();
  try {
    const portfolio = await fetchCareerProfile(link.source_url, options.force ? null : link.content_hash);
    if (portfolio === "not_modified" || (!options.force && portfolio.contentHash === link.content_hash)) {
      await client.from("portfolio_links").update({ last_checked_at: new Date().toISOString(), last_error: null }).eq("user_id", userId);
      return { status: "unchanged" };
    }
    const plan = buildSyncPlan(portfolio, await loadState(userId), new URL(link.source_url).origin, link.source_url, randomUUID);
    const { error } = await client.rpc("apply_portfolio_sync", { p_plan: plan });
    if (error) {
      console.error(JSON.stringify({ event: "portfolio_sync_failed", code: error.code }));
      throw new DomainError("No se pudo aplicar la sincronización.");
    }
    await switchOffRetiredSkills(userId, plan);
    if (portfolio.workPreferences) await applyPortfolioCommitment(portfolio.workPreferences);
    return { status: "synced", report: plan.link.report };
  } catch (cause) {
    const message = cause instanceof DomainError ? cause.message : "Error inesperado al sincronizar.";
    await recordFailure(userId, message);
    throw cause instanceof DomainError ? cause : new DomainError(message);
  }
}

/** Called on app open: at most every 30 minutes, cheap when nothing changed (ETag / content hash). */
export async function autoSyncPortfolio(): Promise<SyncOutcome> {
  const link = await getPortfolioLink();
  if (!link) return { status: "not_configured" };
  const last = link.last_checked_at ? new Date(link.last_checked_at).getTime() : 0;
  if (Date.now() - last < AUTO_SYNC_INTERVAL_MS) return { status: "unchanged" };
  return syncPortfolio();
}
