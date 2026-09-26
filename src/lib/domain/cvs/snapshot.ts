import { z } from "zod";
const item = z.object({ sourceId: z.string(), label: z.string(), detail: z.string(), period: z.string(), body: z.string(), bullets: z.array(z.string()) });
export const cvSnapshotSchema = z.object({
  version: z.literal(1), profileId: z.string().uuid(),
  person: z.object({ name: z.string(), title: z.string(), contact: z.array(z.string()), summary: z.string() }),
  sections: z.array(z.object({ title: z.string(), items: z.array(item) })),
});
export type CvSnapshot = z.infer<typeof cvSnapshotSchema>;
export function selectedRows<T extends { id: string }>(rows: T[], selections: { masterId: string; included: boolean; displayOrder: number }[]) {
  const ids = new Map(rows.map((row) => [row.id, row]));
  return selections.filter((s) => s.included).sort((a,b) => a.displayOrder - b.displayOrder).flatMap((s) => { const row=ids.get(s.masterId); return row ? [row] : []; });
}
