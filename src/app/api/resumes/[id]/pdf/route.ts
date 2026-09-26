import { getCv } from "@/lib/domain/cvs";
import { renderCvPdf } from "@/lib/cv/pdf";
import { DomainError } from "@/lib/domain/shared/errors";
import { z } from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!z.uuid().safeParse(id).success) return Response.json({error:"CV no disponible"},{status:404});
  try {
    const cv=await getCv(id);
    if(!cv) return Response.json({error:"CV no disponible"},{status:404});
    return new Response(new Uint8Array(await renderCvPdf(cv.snapshot)),{headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="CV-${id}.pdf"`,"Cache-Control":"private, no-store"}});
  } catch(error) { return Response.json({error:"No se pudo generar el PDF."},{status:error instanceof DomainError && error.code==="unauthenticated" ? 401 : 500}); }
}
