import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const m = vi.hoisted(() => ({
  getPackage: vi.fn(), decidePackage: vi.fn(), sendMail: vi.fn(), refreshTokens: vi.fn(), notesInsert: vi.fn(),
  connection: null as Record<string, unknown> | null, updates: [] as Record<string, unknown>[], claimed: true,
}));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: async () => "user-1" }));
vi.mock("./package", () => ({ getPackage: m.getPackage, decidePackage: m.decidePackage, isSentApplication: (s?: string) => ["applied", "interview", "rejected", "offer"].includes(s ?? "") }));
vi.mock("@/lib/integrations/microsoft/graph", () => ({ sendMail: m.sendMail }));
vi.mock("@/lib/integrations/microsoft/oauth", () => ({ microsoftConfig: () => ({}), refreshTokens: m.refreshTokens, SEND_SCOPES: ["Mail.Send"] }));
vi.mock("@/lib/documents/photo", () => ({ loadPhoto: async () => null }));
vi.mock("@/lib/documents/application-pdf", () => ({ renderLetterPdf: async () => Buffer.from("letter"), renderApplicationCvPdf: async () => Buffer.from("cv") }));
vi.mock("@/lib/security/crypto", () => ({ decryptSecret: () => "rt-old", encryptSecret: (v: string) => `enc:${v}` }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: () => ({ insert: m.notesInsert }) }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({
  from: () => {
    const chain = {
      select: () => chain, eq: () => chain, or: () => chain,
      maybeSingle: async () => ({ data: m.connection }),
      update: (values: Record<string, unknown>) => { m.updates.push(values); return { eq: () => ({ or: () => ({ select: async () => ({ data: m.claimed ? [{ id: "c1" }] : [] }) }), then: (r: (v: unknown) => void) => r({ error: null }) }) }; },
    };
    return chain;
  },
}) }));
import { sendApplicationEmail } from "./send";

const PKG = "00000000-0000-4000-8000-000000000001";
const ACC = "00000000-0000-4000-8000-0000000000aa";
const pkg = (over: Record<string, unknown> = {}) => ({ id: PKG, jobId: "job-1", status: "draft", locale: "de", application: { status: "preparing", date: null }, letter: {}, contact: null, gaps: [],
  job: { company: "Egli", location: "Gossau", position: "System Engineer", summary: null, url: null }, cv: { person: { name: "Vidal Renao", photoUrl: null, contact: [] } }, ...over });
const input = { accountId: ACC, to: "bewerbung@egli.ch", subject: "Bewerbung als System Engineer", body: "Sehr geehrte Damen und Herren, anbei meine Bewerbung." };

beforeEach(() => {
  vi.clearAllMocks(); m.updates = []; m.claimed = true;
  m.connection = { id: "c1", user_id: "user-1", account_email: "vidalrenao.lab@outlook.com", refresh_token_enc: "x", status: "active", can_send: true };
  m.getPackage.mockResolvedValue(pkg());
  m.refreshTokens.mockResolvedValue({ accessToken: "at", refreshToken: "rt-new", expiresIn: 3600 });
  m.sendMail.mockResolvedValue(undefined);
});

describe("sendApplicationEmail", () => {
  it("blocks malformed vacancy identity and documents awaiting regeneration before sending", async () => {
    m.getPackage.mockResolvedValueOnce(pkg({job:{position:"Übersicht",company:"Benefits"}}));
    await expect(sendApplicationEmail(PKG,input)).rejects.toThrow("Confirma el puesto");
    m.getPackage.mockResolvedValueOnce(pkg({gaps:["Regenera los documentos tras corregir la oferta."]}));
    await expect(sendApplicationEmail(PKG,input)).rejects.toThrow("Regenera los documentos");
    expect(m.sendMail).not.toHaveBeenCalled();
    expect(m.decidePackage).not.toHaveBeenCalled();
  });
  it("sends letter + CV from the user's own send-enabled mailbox, rotates the token and records it as sent", async () => {
    const result = await sendApplicationEmail(PKG, input);
    expect(result).toEqual({ to: "bewerbung@egli.ch", from: "vidalrenao.lab@outlook.com" });
    const mail = m.sendMail.mock.calls[0][1];
    expect(mail.to).toBe("bewerbung@egli.ch");
    expect(mail.attachments.map((a: { name: string }) => a.name)).toEqual(["Vidal_Renao_Motivationsschreiben_DE.pdf", "Vidal_Renao_CV_DE.pdf"]);
    expect(m.updates).toContainEqual({ refresh_token_enc: "enc:rt-new" });
    expect(m.updates.at(-1)).toEqual({ sync_lease_until: null });
    expect(m.decidePackage).toHaveBeenCalledWith(PKG, "sent");
    expect(m.notesInsert).toHaveBeenCalled();
  });

  it("never sends for already applied, decided or invalid input, or without a send-enabled own account", async () => {
    m.getPackage.mockResolvedValueOnce(pkg({ application: { status: "applied", date: "2026-10-14" } }));
    await expect(sendApplicationEmail(PKG, input)).rejects.toThrow("Esta oferta ya está aplicada.");
    m.getPackage.mockResolvedValueOnce(pkg({ status: "sent" }));
    await expect(sendApplicationEmail(PKG, input)).rejects.toThrow("ya está enviada");
    await expect(sendApplicationEmail(PKG, { ...input, to: "not-an-email" })).rejects.toThrow("Revisa el destinatario");
    await expect(sendApplicationEmail(PKG, { ...input, subject: "Hi\nBcc: x@y.z" })).rejects.toThrow("Revisa el destinatario");
    m.connection = { ...m.connection, can_send: false };
    await expect(sendApplicationEmail(PKG, input)).rejects.toThrow("permiso de envío");
    m.connection = null;
    await expect(sendApplicationEmail(PKG, input)).rejects.toThrow("permiso de envío");
    expect(m.sendMail).not.toHaveBeenCalled();
    expect(m.decidePackage).not.toHaveBeenCalled();
  });

  it("does not record anything when Microsoft refuses the send", async () => {
    m.sendMail.mockRejectedValueOnce(new Error("MS_SEND_FORBIDDEN"));
    await expect(sendApplicationEmail(PKG, input)).rejects.toThrow("no tiene permiso de envío");
    expect(m.decidePackage).not.toHaveBeenCalled();
    expect(m.updates.at(-1)).toEqual({ sync_lease_until: null });
  });
});
