import { describe, expect, it, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
const rpc = vi.fn();
const job = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: job }) }) }) }),
}));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user-1" }));
import { enrichOwnJob } from "./enrich";

const ID = "00000000-0000-4000-8000-000000000001";
const POSTING = `IT Support Engineer\nAcme AG\nBasel, BS\nVollständige Stellenbeschreibung\nDu betreust Microsoft 365, Active Directory und Windows 11 Clients nach ITIL. ${"Wir bieten ein tolles Team und moderne Arbeitsplätze. ".repeat(4)}`;

describe("enrichOwnJob («Verificar encaje»)", () => {
  beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ error: null }); });

  it("stores only the catalogue skills the pasted text names, for the caller's own job", async () => {
    job.mockResolvedValue({ data: { id: ID, position: "IT Support Engineer (m/w/d)", owner_user_id: "user-1" } });
    const result = await enrichOwnJob({ jobId: ID, text: POSTING });
    expect(result.verified).toBe(true);
    expect(result.skills).toEqual(expect.arrayContaining(["Microsoft 365", "Active Directory", "ITIL", "Windows 11"]));
    expect(rpc).toHaveBeenCalledWith("enrich_user_job", expect.objectContaining({ p_job: ID, p_skills: result.skills }));
  });

  it("refuses shared catalogue jobs, other users' jobs and text from another posting", async () => {
    job.mockResolvedValue({ data: { id: ID, position: "IT Support Engineer", owner_user_id: null } });
    await expect(enrichOwnJob({ jobId: ID, text: POSTING })).rejects.toThrow("Solo puedes verificar ofertas añadidas a tu cuenta");
    job.mockResolvedValue({ data: { id: ID, position: "Fullstack Web Developer", owner_user_id: "user-1" } });
    await expect(enrichOwnJob({ jobId: ID, text: POSTING })).rejects.toThrow("El texto no parece de esta oferta");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("asks for the full text when it is too short", async () => {
    await expect(enrichOwnJob({ jobId: ID, text: "IT Support Engineer" })).rejects.toThrow("mínimo 200 caracteres");
  });
});
