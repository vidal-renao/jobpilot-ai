import { z } from "zod";
export const settingsSchema = z.object({
  timezone: z.enum(["Europe/Zurich", "Europe/Vienna", "Europe/Madrid", "Europe/London", "UTC"]),
  job_sort: z.enum(["recent", "skills"]),
});
export type AccountSettings = z.infer<typeof settingsSchema>;
export const defaultSettings: AccountSettings = { timezone: "Europe/Zurich", job_sort: "recent" };
