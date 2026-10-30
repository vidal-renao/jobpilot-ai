import "server-only";
import { postingIssues } from "@/lib/domain/jobs/quality";
import { effectivePackageStatus } from "./state";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { freshJobsFilter } from "@/lib/domain/jobs/freshness";
import { getMatchCandidates } from "@/lib/domain/professional-profile/active";
import { bestProfileMatch } from "@/lib/domain/matching/profile-match";
import { normalizeText } from "@/lib/catalogue/roles";

/** Matches that get a draft package automatically when the inbox is opened (never sent). */
export const AUTO_PREPARE = { minScore: 75, maxAgeHours: 48, perVisit: 3 } as const;
const MIN_SCORE = 55;

export interface InboxCandidate { jobId: string; position: string; company: string; location: string; score: number; recommendation: string; whyMatch: string; firstSeenAt: string; url: string | null; auto: boolean }
export interface InboxPackage { id: string; jobId: string; position: string; company: string; locale: string; gaps: number; status: string; updatedAt: string; url: string | null }

/** The daily approval inbox: new verified matches without a package, drafts awaiting a decision, recent decisions. */
export async function loadInbox(now = Date.now()) {
  const userId = await requireUserId();
  const client = await createClient();
  const [candidatesByProfile, packagesResult, applicationsResult, jobsData] = await Promise.all([
    getMatchCandidates(),
    client.from("application_packages").select("id,job_id,locale,gaps,status,updated_at").eq("user_id", userId).order("updated_at", { ascending: false }),
    client.from("applications").select("job_id,status").eq("user_id", userId),
    fetchAllRows((from, to) => client.from("jobs").select("id,company_id,position,location,key_skills,first_seen_at,verified_url").eq("status", "active").not("verified_url", "is", null).or(freshJobsFilter()).order("id").range(from, to)),
  ]);
  if (packagesResult.error || applicationsResult.error || jobsData.error) throw new DomainError("No se pudo cargar la bandeja.");
  const packages = packagesResult.data ?? [];
  const withPackage = new Set(packages.map((p) => p.job_id as string));
  const inPipeline = new Set((applicationsResult.data ?? []).filter((a) => a.status !== "not_applied").map((a) => a.job_id as string));
  const jobs = jobsData.data ?? [];

  // Job rows for packages may be older than the freshness window: load them by id.
  const packageJobIds = [...withPackage].filter((id) => !jobs.some((job) => job.id === id));
  const extraJobs = packageJobIds.length ? (await client.from("jobs").select("id,company_id,position,location,key_skills,first_seen_at,verified_url").in("id", packageJobIds)).data ?? [] : [];
  const jobById = new Map([...jobs, ...extraJobs].map((job) => [job.id as string, job]));
  const scored = jobs.flatMap((job) => {
    if (withPackage.has(job.id) || inPipeline.has(job.id)) return [];
    // Best of all owned profiles; only verified percentages qualify («Por verificar» never auto-prepares).
    const match = bestProfileMatch({ position: job.position, key_skills: job.key_skills ?? [], location: job.location }, candidatesByProfile);
    return match && match.match_score !== null && match.match_score >= MIN_SCORE ? [{ job, match, score: match.match_score }] : [];
  }).sort((a, b) => b.score - a.score || b.job.first_seen_at.localeCompare(a.job.first_seen_at)).slice(0, 200);

  const companyIds = [...new Set([...scored.map((s) => s.job.company_id), ...packages.map((p) => jobById.get(p.job_id)?.company_id)].filter(Boolean))] as string[];
  const companies = companyIds.length ? (await client.from("companies").select("id,name").in("id", companyIds)).data ?? [] : [];
  const companyName = (id: string | null | undefined) => companies.find((c) => c.id === id)?.name ?? "Empresa no indicada";
  // The same vacancy often arrives from several sources (each with its own company row): one per title + company name.
  const sameVacancy = (job: { position: string; company_id: string | null }) => `${normalizeText(job.position)}|${normalizeText(companyName(job.company_id))}`;
  const seen = new Set(packages.flatMap((p) => { const job = jobById.get(p.job_id); return job ? [sameVacancy(job)] : []; }));
  const unique = scored.filter(({ job }) => { const key = sameVacancy(job); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 25);

  let autoLeft: number = AUTO_PREPARE.perVisit;
  const candidates: InboxCandidate[] = unique.filter(({job}) => postingIssues({position:job.position,company:companyName(job.company_id)}).length === 0).map(({ job, match, score }) => {
    const fresh = now - new Date(job.first_seen_at).getTime() <= AUTO_PREPARE.maxAgeHours * 3_600_000;
    const auto = fresh && score >= AUTO_PREPARE.minScore && autoLeft > 0;
    if (auto) autoLeft--;
    return { jobId: job.id, position: job.position, company: companyName(job.company_id), location: job.location, score, recommendation: match.recommendation, whyMatch: match.why_match, firstSeenAt: job.first_seen_at, url: job.verified_url, auto };
  });
  const toPackage = (p: (typeof packages)[number]): InboxPackage => {
    const job = jobById.get(p.job_id);
    return { id: p.id, jobId: p.job_id, position: job?.position ?? "Oferta", company: companyName(job?.company_id), locale: p.locale, gaps: Array.isArray(p.gaps) ? p.gaps.length : 0, status: p.status, updatedAt: p.updated_at, url: job?.verified_url ?? null };
  };
  const appStatus = new Map((applicationsResult.data ?? []).map(a => [a.job_id as string, a.status as string]));
  const resolved = packages.map(p => ({...p, status: effectivePackageStatus(p.status, appStatus.get(p.job_id))}));
  const recentCutoff = now - 14 * 86_400_000;
  return {
    profileName: candidatesByProfile.map((candidate) => candidate.profile.name).join(" + ") || null,
    drafts: resolved.filter((p) => p.status === "draft").map(toPackage),
    decided: resolved.filter((p) => p.status !== "draft" && new Date(p.updated_at).getTime() >= recentCutoff).map(toPackage),
    candidates,
  };
}
