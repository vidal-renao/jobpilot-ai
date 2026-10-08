import { z } from "zod";

/** Payload posted by the Gmail Apps Script for each forwarded job alert. */
export const inboundEmail = z.object({
  messageId: z.string().min(1).max(300),
  from: z.string().max(500),
  subject: z.string().max(1000).default(""),
  html: z.string().max(1_500_000).default(""),
  text: z.string().max(200_000).default(""),
  receivedAt: z.iso.datetime({ offset: true }).optional(),
});
export type InboundEmail = z.infer<typeof inboundEmail>;
