import { z } from "zod";

/**
 * Zod schemas for the Master Career Profile domain — the single source of
 * truth for input shape (docs/ARCHITECTURE.md §3, docs/SECURITY.md §6).
 * Server Actions validate at the boundary with these; never re-validate
 * defensively deeper in the call stack.
 *
 * `user_id` is never part of any input schema — ownership is always derived
 * from the authenticated session server-side, never trusted from the client
 * (docs/SECURITY.md §4).
 */

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((v) => (v === "" ? undefined : v));

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine((v) => v === undefined || z.string().url().safeParse(v).success, {
    message: "Must be a valid URL",
  });

export const personalInfoSchema = z.object({
  fullName: optionalTrimmedString(200),
  headline: optionalTrimmedString(200),
  location: optionalTrimmedString(200),
  phone: optionalTrimmedString(50),
  contactEmail: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === "" ? undefined : v))
    .refine((v) => v === undefined || z.string().email().safeParse(v).success, {
      message: "Must be a valid email address",
    }),
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  githubUrl: optionalUrl,
  summary: optionalTrimmedString(2000),
});
export type PersonalInfoInput = z.infer<typeof personalInfoSchema>;

export const employmentTypeSchema = z.enum([
  "full_time",
  "part_time",
  "contract",
  "internship",
  "self_employed",
]);

export const workExperienceSchema = z
  .object({
    company: z.string().trim().min(1, "Company is required").max(200),
    title: z.string().trim().min(1, "Job title is required").max(200),
    location: optionalTrimmedString(200),
    employmentType: employmentTypeSchema.optional(),
    startDate: z.iso.date("Start date must be a valid date").optional(),
    periodLabel: optionalTrimmedString(100),
    endDate: z.iso.date("End date must be a valid date").optional(),
    currentlyWorkHere: z.boolean().default(false),
    description: optionalTrimmedString(4000),
    achievements: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  })
  .refine((v) => Boolean(v.startDate || v.periodLabel), { message: "Indica una fecha o el período conocido", path: ["startDate"] })
  .refine((v) => v.currentlyWorkHere || v.endDate !== undefined || Boolean(v.periodLabel), {
    message: "End date is required unless this is your current role",
    path: ["endDate"],
  })
  .refine(
    (v) => !v.startDate || v.endDate === undefined || v.endDate >= v.startDate,
    { message: "End date must be on or after the start date", path: ["endDate"] },
  );
export type WorkExperienceInput = z.infer<typeof workExperienceSchema>;

export const educationSchema = z
  .object({
    institution: optionalTrimmedString(200),
    degree: optionalTrimmedString(200),
    fieldOfStudy: optionalTrimmedString(200),
    startDate: z.iso.date("Start date must be a valid date").optional(),
    endDate: z.iso.date("End date must be a valid date").optional(),
    description: optionalTrimmedString(2000),
  })
  .refine(
    (v) => !v.startDate || !v.endDate || v.endDate >= v.startDate,
    { message: "End date must be on or after the start date", path: ["endDate"] },
  ).refine((v) => Boolean(v.degree || v.institution), { message: "Indica la titulación o el centro", path: ["degree"] });
export type EducationInput = z.infer<typeof educationSchema>;

export const certificationSchema = z
  .object({
    name: z.string().trim().min(1, "Certification name is required").max(200),
    issuingOrganization: optionalTrimmedString(200),
    issueDateLabel: optionalTrimmedString(100),
    issueDate: z.iso.date("Issue date must be a valid date").optional(),
    expiryDate: z.iso.date("Expiry date must be a valid date").optional(),
    credentialId: optionalTrimmedString(200),
    credentialUrl: optionalUrl,
  })
  .refine(
    (v) => !v.issueDate || !v.expiryDate || v.expiryDate >= v.issueDate,
    { message: "Expiry date must be on or after the issue date", path: ["expiryDate"] },
  );
export type CertificationInput = z.infer<typeof certificationSchema>;

export const languageProficiencySchema = z.enum([
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
  "native",
  "passive",
]);

export const languageSchema = z.object({
  languageName: z.string().trim().min(1, "Language is required").max(100),
  proficiency: languageProficiencySchema,
});
export type LanguageInput = z.infer<typeof languageSchema>;

export const skillProficiencySchema = z.enum([
  "beginner",
  "intermediate",
  "advanced",
  "expert",
]);

export const skillSchema = z.object({
  displayName: z.string().trim().min(1, "Skill name is required").max(100),
  category: optionalTrimmedString(100),
  proficiency: skillProficiencySchema.optional(),
  yearsExperience: z.number().min(0).max(60).optional(),
});
export type SkillInput = z.infer<typeof skillSchema>;

export const professionalProfileSchema = z.object({
  name: z.string().trim().min(1, "Profile name is required").max(200),
  targetRole: optionalTrimmedString(200),
  targetIndustry: optionalTrimmedString(200),
  summary: optionalTrimmedString(2000),
  isDefault: z.boolean().default(false),
});
export type ProfessionalProfileInput = z.infer<typeof professionalProfileSchema>;

/** For toggling which master records a Professional Profile references. */
export const professionalProfileSelectionSchema = z.object({
  masterId: z.string().uuid(),
  include: z.boolean(),
  displayOrder: z.number().int().min(0).max(1000).default(0),
});
export type ProfessionalProfileSelectionInput = z.infer<
  typeof professionalProfileSelectionSchema
>;
