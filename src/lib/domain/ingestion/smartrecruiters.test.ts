import { describe, it, expect, vi, afterEach } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: mocks.rpc, from: () => ({ update: mocks.update }) }) }));
import { refreshRegionalCatalogue } from "./smartrecruiters";
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("regional worker", () => {
 it("does not fetch when another worker holds the lease", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: false, error: null });
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  expect(await refreshRegionalCatalogue()).toMatchObject({ skipped: true }); expect(fetcher).not.toHaveBeenCalled();
 });
 it("continues healthy sources when one source is down and records partial failure", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/SGS/") ? new Response("", { status: 503 }) : Response.json({ totalFound: 0, content: [] })));
  expect(await refreshRegionalCatalogue()).toMatchObject({ skipped: false, verified: 0, failed: 1 });
  expect(mocks.rpc).toHaveBeenCalledWith("ingest_regional_job_batch", { p_jobs: [], p_failed: 1 });
 });
});
// Explicit read-only live contract smoke. No candidate data or remote writes; opt-in only.
it.skipIf(process.env.JOBPILOT_SOURCE_SMOKE !== "1")("verifies current public source pages", async () => {
 mocks.rpc.mockImplementation(async (name: string, args: { p_jobs?: unknown[]; p_failed?: number }) => {
  if (name === "ingest_regional_job_batch") {
   console.info("PUBLIC_SOURCE_SMOKE", { verified: args.p_jobs?.length, failed: args.p_failed });
   expect(args.p_jobs!.length).toBeGreaterThan(0);
   expect(args.p_failed).toBe(0);
  }
  return { data: true, error: null };
 });
 const result = await refreshRegionalCatalogue(); expect(result.verified).toBeGreaterThan(0);
}, 210000);
