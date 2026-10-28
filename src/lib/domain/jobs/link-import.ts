import { z } from "zod";
import { canonicalJobUrl, EMAIL_SOURCES, skillsInText, type EmailSource } from "@/lib/domain/ingestion/email";
import { plainText } from "@/lib/domain/ingestion/feed";
import { contactFromPosting, contactSchema, type Contact } from "@/lib/domain/applications/letter";

/** What the user confirms before a pasted link becomes a job. Every field stays editable. */
export interface JobDraft {
  url: string | null;
  /** Set when the vacancy is already in JobPilot (e.g. from an alert): it is reused, not duplicated. */
  existingJobId?: string | null;
  title: string;
  company: string;
  /** Workplace (where the job is done). */
  location: string;
  /** Employer's postal address as stated in the posting ("Street 1, 8005 Zürich"); used only for the letter. */
  companyAddress?: string | null;
  workload: string | null;
  datePosted: string | null;
  summary: string | null;
  skills: string[];
  /** Contact person detected in the full posting (first name + surname); prefilled, editable, used for the letter. */
  contact?: Contact | null;
  /** "structured" = schema.org JobPosting found; "basic" = page title only; "none" = nothing readable. */
  quality: "structured" | "basic" | "none";
  /** Preview only: the user's own jobs of the same employer (e.g. the alert of this vacancy), best first. */
  matches?: OwnJobMatch[];
}

/** One of the user's own jobs that the pasted text may describe. */
export interface OwnJobMatch { id: string; title: string; company: string; location: string; workload: string | null; url: string | null; source: string; score: number }

export const jobDraftSchema = z.object({
  url: z.url({ protocol: /^https$/ }).max(2000).nullable(),
  existingJobId: z.uuid().nullable().optional(),
  title: z.string().trim().min(2).max(300),
  company: z.string().trim().max(300),
  location: z.string().trim().max(300),
  companyAddress: z.string().trim().max(300).nullable().optional(),
  workload: z.string().trim().max(50).nullable(),
  datePosted: z.iso.date().nullable(),
  summary: z.string().trim().max(2000).nullable(),
  skills: z.array(z.string().trim().min(1).max(60)).max(40),
  contact: contactSchema.nullable().optional(),
});

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Only public https URLs on a hostname (no IP literals, no credentials, no non-default ports). */
export function parseJobUrl(input: string): URL {
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error("INVALID_URL"); }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) throw new Error("INVALID_URL");
  const host = url.hostname;
  if (!host.includes(".") || PRIVATE_HOST.test(host) || IPV4.test(host) || host.startsWith("[")) throw new Error("INVALID_URL");
  url.hash = "";
  return url;
}

/** True for loopback, private, link-local, CGNAT and other non-public addresses (v4 and v6). */
export function isPrivateAddress(address: string): boolean {
  const v4 = address.startsWith("::ffff:") ? address.slice(7) : address;
  if (IPV4.test(v4)) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  const v6 = address.toLowerCase();
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9")
    || v6.startsWith("fea") || v6.startsWith("feb") || v6.startsWith("ff");
}

/**
 * Known portals: turns any link to a vacancy — including search-result pages that only mark the
 * selected job (Indeed `vjk`, jobs.ch `jobid`, LinkedIn `currentJobId`) and tracking redirects —
 * into its canonical detail URL. Null for other sites (company pages are used as they are).
 */
export function canonicalPortalUrl(href: string): { source: EmailSource; externalId: string; url: string } | null {
  for (const source of EMAIL_SOURCES) {
    const canonical = canonicalJobUrl(href, source);
    if (canonical) return { source, ...canonical };
  }
  return null;
}

/** True when the input is a portal search page without a selected job (nothing to import yet). */
export function isPortalSearchWithoutJob(href: string): boolean {
  try {
    const url = new URL(href);
    return /(^|\.)(indeed\.com|jobs\.ch|jobup\.ch|linkedin\.com)$/.test(url.hostname) && /\/(jobs|stellenangebote|emplois|offres-emplois|vacancies)\/?$|\/jobs\/search/.test(url.pathname) && !canonicalPortalUrl(href);
  } catch { return false; }
}

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const clean = plainText(value).replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, max) : null;
};

/** Visible text keeping block-level line breaks (the contact signature is usually its own lines). */
export function textWithLines(html: string): string {
  const unescaped = html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return unescaped
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
    .split("\n").map((line) => plainText(line)).filter(Boolean).join("\n");
}

const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

type Node = Record<string, unknown>;
const asNodes = (value: unknown): Node[] =>
  Array.isArray(value) ? value.flatMap(asNodes) : value && typeof value === "object" ? [value as Node, ...asNodes((value as Node)["@graph"])] : [];
const isJobPosting = (node: Node) => [node["@type"]].flat().some((type) => typeof type === "string" && type.toLowerCase() === "jobposting");

function jsonLdPostings(html: string): Node[] {
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  const postings: Node[] = [];
  for (const [, raw] of blocks) {
    try { postings.push(...asNodes(JSON.parse(raw.trim())).filter(isJobPosting)); } catch { /* malformed block: ignore */ }
  }
  return postings;
}

function placeOf(posting: Node): string | null {
  const places = [posting.jobLocation].flat().filter(Boolean) as Node[];
  const names = places.map((place) => {
    const address = (place?.address ?? place) as Node;
    return [address?.addressLocality, address?.addressRegion].map((part) => text(part, 100)).filter(Boolean).join(", ");
  }).filter(Boolean);
  if (names.length) return [...new Set(names)].join(" · ").slice(0, 300);
  return [posting.jobLocationType].flat().some((type) => String(type).toUpperCase() === "TELECOMMUTE") ? "Remote" : null;
}

const meta = (html: string, key: string) => {
  const match = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`, "i"))
    ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`, "i"));
  return match ? text(decode(match[1]), 300) : null;
};

const WORKLOAD = /\b(\d{2,3}\s*(?:[-–]\s*\d{2,3}\s*)?%)/;

/** Builds a draft from a job page. Prefers schema.org JobPosting (used by most portals for SEO), then page metadata. */
export function extractJobDraft(html: string, url: string): JobDraft {
  const posting = jsonLdPostings(html)[0];
  if (posting) {
    const description = text(posting.description, 20000) ?? "";
    const org = posting.hiringOrganization as Node | string | undefined;
    const title = text(posting.title, 300) ?? "";
    const date = typeof posting.datePosted === "string" ? posting.datePosted.slice(0, 10) : null;
    return {
      url, title,
      company: text(typeof org === "string" ? org : org?.name, 300) ?? "",
      location: placeOf(posting) ?? "",
      workload: title.match(WORKLOAD)?.[1]?.replace(/\s+/g, "") ?? description.match(WORKLOAD)?.[1]?.replace(/\s+/g, "") ?? null,
      datePosted: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      summary: description ? description.slice(0, 600) : null,
      skills: skillsInText(`${title} ${description}`).slice(0, 40),
      contact: typeof posting.description === "string" ? contactFromPosting(textWithLines(posting.description)) : null,
      quality: title.length >= 2 ? "structured" : "basic",
    };
  }
  const rawTitle = meta(html, "og:title") ?? text(decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""), 300) ?? "";
  const description = meta(html, "og:description") ?? meta(html, "description");
  return {
    url, title: rawTitle, company: meta(html, "og:site_name") ?? "", location: "",
    workload: rawTitle.match(WORKLOAD)?.[1]?.replace(/\s+/g, "") ?? null, datePosted: null,
    summary: description, skills: skillsInText(`${rawTitle} ${description ?? ""}`).slice(0, 40),
    contact: contactFromPosting(textWithLines(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? "")),
    quality: rawTitle.length >= 2 ? "basic" : "none",
  };
}

/** Empty draft for portals that do not let the page be read (login walls): the user fills it in. */
export const emptyDraft = (url: string | null): JobDraft =>
  ({ url, title: "", company: "", location: "", workload: null, datePosted: null, summary: null, skills: [], contact: null, quality: "none" });
