import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { processMailEvents } from "./mail-events";
import type { TrackedApplication } from "./mail-status";

function fakeAdmin(duplicate = false) {
  const writes: { table: string; op: string; values: Record<string, unknown> }[] = [];
  const admin = {
    from: (table: string) => ({
      upsert: (values: Record<string, unknown>) => { writes.push({ table, op: "upsert", values }); return { select: async () => ({ data: duplicate ? [] : [{ id: "e1" }], error: null }) }; },
      insert: async (values: Record<string, unknown>) => { writes.push({ table, op: "insert", values }); return { error: null }; },
      update: (values: Record<string, unknown>) => { writes.push({ table, op: "update", values }); return { eq: () => ({ eq: async () => ({ error: null }) }) }; },
    }),
  };
  return { admin: admin as never, writes };
}

const mailbox = "vidal-31@hotmail.com";
const message = (over: Partial<{ from: string; to: string[]; subject: string; html: string }>) => ({
  id: "AAMk-test-1", internetMessageId: "<m1@x>", receivedAt: "2026-10-20T08:00:00Z", from: "hr@callista.ch", to: [mailbox], subject: "Ihre Bewerbung", html: "", ...over,
});

describe("processMailEvents", () => {
  it("records a rejection once: event, note without mail content, forward status", async () => {
    const tracked: TrackedApplication[] = [{ jobId: "j1", status: "applied", company: "Callista Group AG", jobUrl: null }];
    const { admin, writes } = fakeAdmin();
    const count = await processMailEvents(admin, "u1", mailbox, [message({ html: "Leider können wir Ihre Bewerbung nicht berücksichtigen." })], tracked);
    expect(count).toBe(1);
    expect(writes.find((w) => w.table === "application_mail_events")?.values).toMatchObject({ user_id: "u1", job_id: "j1", message_id: "<m1@x>", kind: "rejected" });
    const note = writes.find((w) => w.table === "notes")?.values.body as string;
    expect(note).toBe("Detectado en tu correo: respuesta negativa. (2026-10-20)");
    expect(note).not.toContain("Leider");
    expect(writes.find((w) => w.table === "applications")?.values).toMatchObject({ status: "rejected" });
    expect(tracked[0].status).toBe("rejected");
  });

  it("sets date and follow-up when an application is sent from the mailbox", async () => {
    const tracked: TrackedApplication[] = [{ jobId: "j2", status: "preparing", company: "Gebrüder Egli Maschinen AG", jobUrl: null }];
    const { admin, writes } = fakeAdmin();
    await processMailEvents(admin, "u1", mailbox, [message({ from: mailbox, to: ["bewerbung@gebr-egli.ch"], subject: "Bewerbung als System Engineer" })], tracked);
    expect(writes.find((w) => w.table === "applications")?.values).toMatchObject({ status: "applied", application_date: "2026-10-20", follow_up_date: "2026-10-27" });
  });

  it("does nothing for an already processed message", async () => {
    const tracked: TrackedApplication[] = [{ jobId: "j1", status: "applied", company: "Callista Group AG", jobUrl: null }];
    const { admin, writes } = fakeAdmin(true);
    expect(await processMailEvents(admin, "u1", mailbox, [message({ html: "Leider müssen wir absagen." })], tracked)).toBe(0);
    expect(writes.filter((w) => w.table !== "application_mail_events")).toEqual([]);
  });

  it("ignores unrelated mail", async () => {
    const { admin, writes } = fakeAdmin();
    expect(await processMailEvents(admin, "u1", mailbox, [message({ from: "news@shop.ch", subject: "Angebote" })], [])).toBe(0);
    expect(writes).toEqual([]);
  });
});
