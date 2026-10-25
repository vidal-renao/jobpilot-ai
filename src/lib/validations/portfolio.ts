import { z } from "zod";

/** Boundary schema for the portfolio career profile (schema v1, see vidal-pro-portfolio /api/career-profile). */
const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const knowledge = z.object({ area: text(100), detail: text(500) });
const variant = z.object({
  role: text(200),
  specialties: text(300),
  profile: text(3000),
  competencies: z.array(text(300)).max(30),
  knowledge: z.array(knowledge).max(30),
});
const localeData = z.object({
  availability: text(150),
  /** Work commitment sentence as printed on the portfolio CV (optional for older portfolio deploys). */
  commitment: text(300).optional(),
  residency: text(200).nullable(),
  license: text(200).nullable(),
  variants: z.object({ fullstack: variant, systems: variant }),
  experience: z.array(z.object({
    // Own projects have a title and no employer («Eigene IT-Projekte»): company may be empty.
    id, title: text(200), company: z.string().trim().max(200), location: text(200), period: text(100), highlights: z.array(text(500)).max(20),
  })).max(40),
  education: z.array(z.object({ id, title: text(300), detail: text(500) })).max(20),
  certifications: z.array(z.object({ id, title: text(300), detail: text(300) })).max(40),
  languages: z.array(z.object({ id, name: text(60), level: text(100) })).max(15),
});
export const PORTFOLIO_LOCALES = ["es", "de", "en"] as const;
export type PortfolioLocale = (typeof PORTFOLIO_LOCALES)[number];
export const VARIANTS = ["fullstack", "systems"] as const;
export type PortfolioVariant = (typeof VARIANTS)[number];

export const careerProfileSchema = z.object({
  schemaVersion: z.literal(1),
  name: text(200),
  photoPath: z.string().regex(/^\/[A-Za-z0-9._/-]{1,200}$/),
  /** The same commitment as flags: the portfolio is the only place where the user states it. */
  workPreferences: z.object({
    seeksPermanent: z.boolean(), openToOnCall: z.boolean(), openToTravel: z.boolean(), flexibleHours: z.boolean(), openToRelocation: z.boolean(),
  }).optional(),
  locales: z.object({ es: localeData, de: localeData, en: localeData }),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
});
export type CareerProfile = z.infer<typeof careerProfileSchema>;
export type CareerLocaleData = z.infer<typeof localeData>;
export type CareerVariant = z.infer<typeof variant>;

/** https only, a public DNS name (no IP literal, credentials, port or localhost). */
export const portfolioUrlSchema = z.string().trim().max(500).refine((value) => {
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.search && !url.hash
    && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname) && !/^\d+(\.\d+){3}$/.test(url.hostname)
    && !/(^|\.)(localhost|local|internal)$/.test(url.hostname)
    && /^(\/[A-Za-z0-9._~/-]*)?$/.test(url.pathname);
}, "URL https pública requerida");
