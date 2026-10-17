import { catalogueSkills, plainText } from "./feed";

/** Job-alert senders accepted by the inbound endpoint. Anything else is ignored. */
export const EMAIL_SOURCES = ["jobs-ch", "jobup", "indeed", "linkedin", "job-room", "ostjobs"] as const;
export type EmailSource = (typeof EMAIL_SOURCES)[number];

export interface EmailJob {
  externalId: string;
  title: string;
  company: string | null;
  location: string | null;
  workload: string | null;
  url: string;
  skills: string[];
  summary: string | null;
}

const SENDER_DOMAINS: ReadonlyArray<[RegExp, EmailSource]> = [
  [/(^|\.)jobs\.ch$/, "jobs-ch"],
  [/(^|\.)jobup\.ch$/, "jobup"],
  [/(^|\.)indeed(e?mail)?\.com$/, "indeed"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)(job-room\.ch|arbeit\.swiss)$/, "job-room"],
  [/(^|\.)ostjob\.ch$/, "ostjobs"],
];

const ADDRESS = /[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/;

function sourceFromAddress(value: string): EmailSource | null {
  const domain = value.match(ADDRESS)?.[1]?.toLowerCase();
  if (!domain) return null;
  return SENDER_DOMAINS.find(([pattern]) => pattern.test(domain))?.[1] ?? null;
}

/**
 * The original alert sender. Outlook "redirect" keeps it in From; a plain
 * "forward" replaces it, so the quoted header block of the body is checked too.
 */
export function detectSource(from: string, text: string): EmailSource | null {
  const direct = sourceFromAddress(from);
  if (direct) return direct;
  const quoted = text.slice(0, 4000).match(/^\s*(?:From|Von|De|Da)\s*:\s*(.+)$/im)?.[1];
  return quoted ? sourceFromAddress(quoted) : null;
}

interface Canonical { externalId: string; url: string }

/** Map any link (including tracking redirects) to the one canonical job URL, or null. */
export function canonicalJobUrl(href: string, source: EmailSource, depth = 0): Canonical | null {
  let url: URL;
  try { url = new URL(href.replace(/&amp;/g, "&")); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname;
  let match: RegExpMatchArray | null;

  if (source === "jobs-ch" && /(^|\.)jobs\.ch$/.test(host) && (match = path.match(/^\/(de|fr|en)\/([a-z-]+)\/detail\/([0-9a-f-]{36})\/?$/))) {
    return { externalId: match[3], url: `https://www.jobs.ch/${match[1]}/${match[2]}/detail/${match[3]}/` };
  }
  if (source === "jobup" && /(^|\.)jobup\.ch$/.test(host) && (match = path.match(/^\/(de|fr|en)\/([a-z-]+)\/detail\/([0-9a-f-]{36})\/?$/))) {
    return { externalId: match[3], url: `https://www.jobup.ch/${match[1]}/${match[2]}/detail/${match[3]}/` };
  }
  // Search result pages carry the selected job in a query parameter (jobs.ch/jobup: jobid).
  if ((source === "jobs-ch" || source === "jobup") && (source === "jobs-ch" ? /(^|\.)jobs\.ch$/ : /(^|\.)jobup\.ch$/).test(host)) {
    const id = url.searchParams.get("jobid");
    // Canonical form used by the alert ingestion too, so the same vacancy is recognised whichever link was pasted.
    if (id && /^[0-9a-f-]{36}$/.test(id)) return { externalId: id, url: `https://www.${source === "jobs-ch" ? "jobs.ch" : "jobup.ch"}/de/stellenangebote/detail/${id}/` };
  }
  if (source === "indeed" && /(^|\.)indeed\.com$/.test(host)) {
    // fromjk: company/apply links copied from a job page carry the viewed vacancy.
    const jk = url.searchParams.get("jk") ?? url.searchParams.get("vjk") ?? url.searchParams.get("fromjk");
    if (jk && /^[0-9a-f]{16}$/.test(jk)) return { externalId: jk, url: `https://ch.indeed.com/viewjob?jk=${jk}` };
  }
  if (source === "linkedin" && /(^|\.)linkedin\.com$/.test(host)) {
    const current = url.searchParams.get("currentJobId");
    if (current && /^\d{6,20}$/.test(current)) return { externalId: current, url: `https://www.linkedin.com/jobs/view/${current}/` };
  }
  if (source === "linkedin" && /(^|\.)linkedin\.com$/.test(host) && (match = path.match(/^\/(?:comm\/)?jobs\/view\/(?:[^/]*?-)?(\d{6,20})\/?$/))) {
    return { externalId: match[1], url: `https://www.linkedin.com/jobs/view/${match[1]}/` };
  }
  if (source === "job-room" && /(^|\.)job-room\.ch$/.test(host) && (match = path.match(/^\/job-search\/([0-9a-f-]{36})\/?$/))) {
    return { externalId: match[1], url: `https://www.job-room.ch/job-search/${match[1]}` };
  }
  if (source === "ostjobs" && /(^|\.)ostjob\.ch$/.test(host) && (match = path.match(/^\/job\/([a-z0-9-]{1,200})\/(\d{3,12})\/?$/))) {
    return { externalId: match[2], url: `https://www.ostjob.ch/job/${match[1]}/${match[2]}` };
  }
  // Tracking links wrap the real destination in a query parameter.
  if (depth < 2) {
    for (const value of url.searchParams.values()) {
      if (/^https?:\/\//i.test(value)) {
        const nested = canonicalJobUrl(value, source, depth + 1);
        if (nested) return nested;
      }
    }
  }
  return null;
}

const ALERT_NOISE = /^(easily apply|just posted|new|neu|nouveau|nuevo|sponsored|gesponsert|\d+\+? (days?|tage?n?|jours?) ago|vor \d+ tagen?|il y a \d+ jours?|actively recruiting|be an early applicant)$/i;

/** Literal catalogue skills found in the visible alert text (title + snippet). Never inferred. */
export function skillsInText(text: string): string[] {
  const haystack = ` ${text.toLowerCase()} `;
  return catalogueSkills.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(haystack);
  });
}

const GENERIC_LINK_TEXT = /^(apply|apply now|view job|see job|jetzt bewerben|bewerben|stelle ansehen|job ansehen|mehr erfahren|details|postuler|voir l'offre|ver oferta|more|mehr)$/i;
const WORKLOAD = /\b(\d{2,3}\s*(?:-|–|bis)\s*\d{2,3}\s*%|\d{2,3}\s*%)/;

/** Split the visible text after a link into short candidate fields (company, location…). */
function followingFields(html: string, from: number): string[] {
  const next = html.slice(from, from + 1500);
  const segment = next.split(/<a\b/i)[0];
  return segment
    .replace(/<(br|\/p|\/div|\/td|\/tr|\/li|\/span|\/h\d)\b[^>]*>/gi, "\n")
    .split(/\n|·|\||•/)
    // The 1.5 KB window can end inside a tag: drop any unterminated "<…" before stripping markup.
    .map((part) => plainText(part.replace(/<[^>]*$/, "")))
    .filter((part) => part.length >= 2 && part.length <= 120 && !/[<>]/.test(part));
}

/**
 * Extract jobs from an alert email. Deterministic: link pattern -> canonical URL,
 * link text -> title, the next short text fields -> company / location / workload.
 * Fields that cannot be read with confidence stay null; nothing is invented.
 */
export function parseAlertEmail(html: string, source: EmailSource): EmailJob[] {
  const jobs = new Map<string, EmailJob>();
  const anchor = /<a\b[^>]*?href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(anchor)) {
    const canonical = canonicalJobUrl(match[2], source);
    if (!canonical) continue;
    const title = plainText(match[3]);
    const existing = jobs.get(canonical.externalId);
    const usableTitle = title.length >= 3 && title.length <= 300 && !GENERIC_LINK_TEXT.test(title);
    if (existing && (!usableTitle || existing.title.length >= title.length)) continue;
    if (!usableTitle && !existing) {
      jobs.set(canonical.externalId, { ...canonical, title: "", company: null, location: null, workload: null, skills: [], summary: null });
      continue;
    }
    if (!usableTitle) continue;
    const fields = followingFields(html, (match.index ?? 0) + match[0].length).filter((field) => field !== title);
    const workloadField = fields.find((field) => WORKLOAD.test(field));
    const rest = fields.filter((field) => field !== workloadField && !GENERIC_LINK_TEXT.test(field) && !ALERT_NOISE.test(field));
    const summary = rest.slice(2).join(" · ").slice(0, 600) || null;
    jobs.set(canonical.externalId, {
      ...canonical,
      title,
      company: rest[0] ?? null,
      location: rest[1] ?? null,
      workload: (workloadField ?? title).match(WORKLOAD)?.[1].replace(/\s+/g, "") ?? null,
      skills: skillsInText(`${title} ${summary ?? ""}`).slice(0, 40),
      summary,
    });
  }
  return [...jobs.values()].filter((job) => job.title.length >= 3).slice(0, 200);
}
