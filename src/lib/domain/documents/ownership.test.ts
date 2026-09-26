import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ user: vi.fn(), client: vi.fn(), admin: vi.fn(), parse: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/domain/shared/auth-context", () => ({ requireUserId: m.user, ensureProfileRow: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: m.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: m.admin }));
vi.mock("@/lib/ai/parsing/document", () => ({ extractPdfText: m.parse, validatePdfStructure: vi.fn() }));
import { extractDocumentText, createDocumentDownloadUrl } from "./index";
const id = "c0000000-0000-4000-8000-00000000000c";
beforeEach(() => vi.clearAllMocks());
describe("privileged document boundary", () => {
  it("rejects unauthenticated calls before opening an admin client", async () => {
    m.user.mockRejectedValue(new Error("No session"));
    await expect(extractDocumentText(id)).rejects.toThrow("No session");
    expect(m.admin).not.toHaveBeenCalled(); expect(m.parse).not.toHaveBeenCalled();
  });
  it("never elevates or signs a URL when RLS hides another user's document", async () => {
    m.user.mockResolvedValue("user-B");
    const q = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn().mockResolvedValue({ data: null, error: null }) };
    q.select.mockReturnValue(q); q.eq.mockReturnValue(q); q.is.mockReturnValue(q);
    m.client.mockResolvedValue({ from: () => q });
    await expect(extractDocumentText(id)).rejects.toThrow("Documento no encontrado");
    await expect(createDocumentDownloadUrl(id)).rejects.toThrow("Documento no encontrado");
    expect(q.eq).toHaveBeenCalledWith("user_id", "user-B");
    expect(q.is).toHaveBeenCalledWith("deleted_at", null);
    expect(m.admin).not.toHaveBeenCalled(); expect(m.parse).not.toHaveBeenCalled();
  });
});
