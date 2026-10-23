import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { MIN_VERIFIABLE_SKILLS } from "@/lib/domain/matching/profile-match";
import { draftFromPostingText, MAX_POSTING_TEXT, titleAppearsInText, workplaceInText } from "./posting-text";

export const MIN_ENRICH_TEXT = 200;
const enrichInput = z.object({ jobId: z.uuid(), text: z.string().trim().min(MIN_ENRICH_TEXT).max(MAX_POSTING_TEXT) });
const validation = (message: string) => new DomainError(message, "validation_failed");

export interface EnrichResult { skills: string[]; verified: boolean }

/**
 * «Verificar encaje»: completes one of the caller's own jobs (an alert without description) with the
 * skills and summary found in the posting text the user pasted. Only catalogue skills the text names
 * are stored; nothing is inferred. A labelled workplace and the employer address stated in the text
 * are stored too. `jobpilot.enrich_user_job` re-checks ownership (owner = auth.uid()).
 */
export async function enrichOwnJob(input: unknown): Promise<EnrichResult> {
  const parsed = enrichInput.safeParse(input);
  if (!parsed.success) throw validation(`Pega el texto completo de la oferta (mínimo ${MIN_ENRICH_TEXT} caracteres).`);
  const userId = await requireUserId();
  const client = await createClient();
  const { data: job } = await client.from("jobs").select("id,position,owner_user_id").eq("id", parsed.data.jobId).maybeSingle();
  if (!job || job.owner_user_id !== userId) throw validation("Solo puedes verificar ofertas añadidas a tu cuenta (alertas, enlaces o altas manuales).");
  if (!titleAppearsInText(job.position as string, parsed.data.text)) {
    throw validation(`El texto no parece de esta oferta: no aparece «${job.position as string}». Revisa que has copiado el anuncio correcto.`);
  }
  const draft = draftFromPostingText(parsed.data.text);
  // Only a workplace the posting labels ("Anstellungsort") replaces the stored one; the address is kept for the letter.
  const { error } = await client.rpc("enrich_user_job", {
    p_job: job.id, p_skills: draft.skills, p_summary: draft.summary ?? "",
    p_location: workplaceInText(parsed.data.text), p_address: draft.companyAddress ?? null,
  });
  if (error) throw validation("No se pudo guardar la verificación. Inténtalo de nuevo.");
  return { skills: draft.skills, verified: draft.skills.length >= MIN_VERIFIABLE_SKILLS };
}
