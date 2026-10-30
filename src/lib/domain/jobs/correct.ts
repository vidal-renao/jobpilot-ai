import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { postingIssues } from "./quality";
export async function correctJobIdentity(jobId: string, position: string, company: string) {
 await requireUserId();
 const issues = postingIssues({position,company});
 if (issues.length || position.length>200 || company.length>300) throw new DomainError(issues.join(" ") || "Revisa los datos de la oferta.", "validation_failed");
 const client=await createClient();
 const {error}=await client.rpc("correct_user_job_identity",{p_job:jobId,p_position:position.trim(),p_company:company.trim()});
 if(error) throw new DomainError("No se pudo corregir la oferta. Solo puedes editar ofertas propias que no hayas enviado.");
}
