import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user-1" }));

type Result = { data: unknown; error: null };
const state = vi.hoisted(() => ({ app: "applied" as string | null, sentMail: [] as object[], sentNote: [] as object[], updates: [] as { table: string; values: Record<string, unknown> }[] }));
function chain(table: string) {
  let values: Record<string, unknown> | null = null;
  const result = (): Result => {
    if (values) { state.updates.push({ table, values }); return { data: table === "application_packages" ? { job_id: "job-1" } : null, error: null }; }
    if (table === "application_packages") return { data: { job_id: "job-1" }, error: null };
    if (table === "applications") return { data: state.app ? { status: state.app } : null, error: null };
    if (table === "application_mail_events") return { data: state.sentMail, error: null };
    return { data: state.sentNote, error: null };
  };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "like", "limit"]) q[m] = () => q;
  q.update = (v: Record<string, unknown>) => { values = v; return q; };
  q.maybeSingle = async () => result();
  q.then = (resolve: (r: Result) => unknown) => Promise.resolve(result()).then(resolve);
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: chain }) }));
import { decidePackage } from "./package";

const ID = "00000000-0000-4000-8000-000000000001";
beforeEach(() => { state.app = "applied"; state.sentMail = []; state.sentNote = []; state.updates = []; });

describe("decidePackage(draft): «no la he enviado»", () => {
  it("removes «Aplicado», date and follow-up when nothing proves it was sent", async () => {
    await decidePackage(ID, "draft");
    expect(state.updates).toContainEqual({ table: "applications", values: expect.objectContaining({ status: "preparing", application_date: null, follow_up_date: null }) });
    expect(state.updates).toContainEqual({ table: "application_packages", values: { status: "draft", decided_at: null } });
  });

  it("refuses when an application e-mail was really sent or the employer already answered", async () => {
    state.sentNote = [{ created_at: "2026-10-14" }];
    await expect(decidePackage(ID, "draft")).rejects.toThrow("Consta un correo de candidatura enviado");
    state.sentNote = []; state.sentMail = [{ occurred_at: "2026-10-14" }];
    await expect(decidePackage(ID, "draft")).rejects.toThrow("Consta un correo de candidatura enviado");
    state.sentMail = []; state.app = "interview";
    await expect(decidePackage(ID, "draft")).rejects.toThrow("ya tiene respuesta del empleador");
    expect(state.updates).toEqual([]);
  });
});
