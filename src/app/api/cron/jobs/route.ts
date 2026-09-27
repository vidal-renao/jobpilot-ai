import { timingSafeEqual } from "node:crypto";
import { refreshJobCatalogue } from "@/lib/domain/ingestion";
export const runtime="nodejs";
export const maxDuration=300;
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  const supplied=request.headers.get("authorization") ?? "";
  const expected=Buffer.from(`Bearer ${secret}`);
  const actual=Buffer.from(supplied);
  if(!secret || actual.length!==expected.length || !timingSafeEqual(actual,expected))return Response.json({error:"Unauthorized"},{status:401});
  try{return Response.json(await refreshJobCatalogue(),{headers:{"Cache-Control":"no-store"}});}
  catch{return Response.json({error:"Catalogue refresh failed"},{status:503});}
}
