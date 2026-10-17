import { z } from "zod";
import { plainText } from "./feed";

export const REGIONAL_BOARDS = { SGS: "ch", AccorHotel: "ch", LiechtensteinischeLandesverwaltung: "li" } as const;
export type RegionalBoard = keyof typeof REGIONAL_BOARDS;
export const postingSchema = z.object({
  id: z.string().regex(/^\d+$/), name: z.string().min(2).max(500),
  company: z.object({ identifier: z.string(), name: z.string().min(1).max(300) }),
  location: z.object({ country: z.string(), city: z.string(), region: z.string().optional(), remote: z.boolean().optional(), hybrid: z.boolean().optional() }),
  releasedDate: z.string().datetime().optional(), postingUrl: z.url(),
  jobAd: z.object({ sections: z.object({ jobDescription: z.object({ text: z.string().max(200000) }).optional(), qualifications: z.object({ text: z.string().max(200000) }).optional() }) }),
});
export function regionalPosting(value: unknown, board: RegionalBoard, id: string) {
  const parsed = postingSchema.safeParse(value);
  if (!parsed.success) return null;
  const item = parsed.data;
  const url = new URL(item.postingUrl);
  if (item.id !== id || item.company.identifier !== board || item.location.country.toLowerCase() !== REGIONAL_BOARDS[board]
    || url.protocol !== "https:" || url.hostname !== "jobs.smartrecruiters.com" || url.port || url.username || url.password || url.search || url.hash
    || !new RegExp(`^/${board}/${id}(?:-[^/]+)?$`).test(url.pathname)) return null;
  const country = REGIONAL_BOARDS[board] === "ch" ? "Switzerland" : "Liechtenstein";
  const summary = plainText([item.jobAd.sections.jobDescription?.text, item.jobAd.sections.qualifications?.text].filter(Boolean).join(" "));
  return { slug: `${board}:${id}`, title: item.name, company: item.company.name,
    location: [item.location.city, item.location.region, country].filter(Boolean).join(", "),
    url: url.href, summary: summary.slice(0, 600), skills: [],
    // Unknown skills stay unknown; IT-only keyword extraction would misrepresent other sectors.
    workModel: item.location.remote ? "remote" : item.location.hybrid ? "hybrid" : null,
    contractType: null, datePosted: item.releasedDate?.slice(0, 10) ?? null };
}

/** Match the semantic posting title, not SmartRecruiters' preceding browser-warning heading. */
export function regionalDetailMatches(html: string, title: string) {
  const heading = html.match(/<h1\b[^>]*itemprop=["']title["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  return Boolean(heading && plainText(heading).toLowerCase() === plainText(title).toLowerCase());
}
