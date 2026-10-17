import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { boundedText } from "./feed";
import { REGIONAL_BOARDS, regionalDetailMatches, regionalPosting, type RegionalBoard } from "./smartrecruiters-feed";

const listing = z.object({ totalFound: z.number().int().nonnegative(), content: z.array(z.object({ id: z.string().regex(/^\d+$/) })) });
async function readJson(url: string) {
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) { await response.body?.cancel(); throw new Error("REGIONAL_SOURCE_UNAVAILABLE"); }
  return JSON.parse(await boundedText(response, 4000000));
}
/** Public employer postings only; never sends profiles, cookies or candidate identifiers. */
export async function refreshRegionalCatalogue() {
  const client = createAdminClient();
  const lease = await client.rpc("claim_job_ingestion", { p_source: "smartrecruiters" });
  if (lease.error) throw new Error("REGIONAL_LEASE_FAILED");
  if (!lease.data) return { skipped: true, verified: 0, failed: 0 };
  const accepted: NonNullable<ReturnType<typeof regionalPosting>>[] = [];
  let failed = 0;
  const deadline = Date.now() + 180000;
  await Promise.all((Object.keys(REGIONAL_BOARDS) as RegionalBoard[]).map(async board => {
    try {
      const ids = new Set<string>();
      for (let offset = 0; offset < 500; offset += 100) {
        if (Date.now() >= deadline) throw new Error("REGIONAL_DEADLINE");
        const result = listing.parse(await readJson(`https://api.smartrecruiters.com/v1/companies/${board}/postings?country=${REGIONAL_BOARDS[board]}&destination=PUBLIC&limit=100&offset=${offset}`));
        for (const item of result.content) ids.add(item.id);
        if (offset + result.content.length >= result.totalFound || !result.content.length) break;
      }
      const queue = [...ids]; let cursor = 0;
      await Promise.all(Array.from({ length: 3 }, async () => {
        while (cursor < queue.length && Date.now() < deadline) {
          const id = queue[cursor++];
          try {
            const item = regionalPosting(await readJson(`https://api.smartrecruiters.com/v1/companies/${board}/postings/${id}`), board, id);
            if (!item) { console.warn("REGIONAL_INVALID_POSTING", board, id); failed++; continue; }
            const response = await fetch(item.url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) });
            if (response.status === 200 && response.headers.get("content-type")?.includes("text/html")) {
              if (regionalDetailMatches(await boundedText(response, 1500000), item.title)) accepted.push(item);
              else { console.warn("REGIONAL_TITLE_MISMATCH", board, id); failed++; }
            } else { console.warn("REGIONAL_HTTP_FAILURE", board, id, response.status); await response.body?.cancel(); failed++; }
          } catch { failed++; }
        }
      }));
      failed += queue.length - cursor;
    } catch { failed++; }
  }));
  const result = await client.rpc("ingest_regional_job_batch", { p_jobs: accepted, p_failed: failed });
  if (result.error) {
    await client.from("ingestion_state").update({ status: "failed", error_code: "REGIONAL_WRITE_FAILED", completed_at: new Date().toISOString() }).eq("source_key", "smartrecruiters");
    throw new Error("REGIONAL_WRITE_FAILED");
  }
  return { skipped: false, verified: accepted.length, failed };
}
