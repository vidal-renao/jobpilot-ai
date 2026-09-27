import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeFeedItem, detailMatches, boundedText, BOARDS, type Board } from "./feed";

/** Fixed public employer boards only. No candidate information leaves JobPilot. */
export async function refreshJobCatalogue() {
 const client=createAdminClient();
 const lease=await client.rpc("claim_job_ingestion",{p_source:"greenhouse"});
 if(lease.error)throw new Error("INGESTION_LEASE_FAILED");
 if(!lease.data)return {skipped:true};
 try {
  const batches=await Promise.all((Object.keys(BOARDS) as Board[]).map(async board=>{
   const response=await fetch(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`,{signal:AbortSignal.timeout(25000),redirect:"error",cache:"no-store"});
   if(!response.ok)throw new Error("SOURCE_UNAVAILABLE");
   const json=JSON.parse(await boundedText(response,12000000));
   if(!Array.isArray(json.jobs))throw new Error("SOURCE_FORMAT_CHANGED");
   return json.jobs.map((item:unknown)=>normalizeFeedItem(item,board)).filter((item:ReturnType<typeof normalizeFeedItem>)=>item!==null) as NonNullable<ReturnType<typeof normalizeFeedItem>>[];
  }));
  const candidates=[...new Map(batches.flat().map(item=>[item.url,item])).values()].slice(0,1000);
  const accepted:typeof candidates=[];let cursor=0;const deadline=Date.now()+220000;
  await Promise.all(Array.from({length:8},async()=>{
   while(cursor<candidates.length && Date.now()<deadline){
    const item=candidates[cursor++];
    try {
     const page=await fetch(item.url,{signal:AbortSignal.timeout(5000),redirect:"manual",cache:"no-store"});
     if(page.status===200 && page.headers.get("content-type")?.includes("text/html")) {
      if(detailMatches(await boundedText(page,1500000),item.title))accepted.push(item);
     }else await page.body?.cancel();
    }catch{/* No evidence: exclude the URL from the verified catalogue. */}
   }
  }));
  if(!accepted.length)throw new Error("NO_LINKS_VERIFIED");
  const result=await client.rpc("ingest_job_batch",{p_jobs:accepted});
  if(result.error)throw new Error("INGESTION_WRITE_FAILED");
  return {skipped:false,verified:result.data,checked:cursor};
 }catch(error){
  const known=new Set(["SOURCE_UNAVAILABLE","SOURCE_TOO_LARGE","SOURCE_FORMAT_CHANGED","NO_LINKS_VERIFIED","INGESTION_WRITE_FAILED"]);
  const code=error instanceof Error && known.has(error.message)?error.message:"SOURCE_REQUEST_FAILED";
  await client.from("ingestion_state").update({status:"failed",error_code:code,completed_at:new Date().toISOString()}).eq("source_key","greenhouse");
  throw new Error(code);
 }
}
