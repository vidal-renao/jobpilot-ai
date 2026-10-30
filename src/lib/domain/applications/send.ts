import "server-only";
import { STALE_DOCUMENTS, postingIssues } from "@/lib/domain/jobs/quality";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { DomainError } from "@/lib/domain/shared/errors";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { microsoftConfig, refreshTokens, SEND_SCOPES } from "@/lib/integrations/microsoft/oauth";
import { sendMail } from "@/lib/integrations/microsoft/graph";
import { tokenAad } from "@/lib/domain/ingestion/mail-sync";
import { loadPhoto } from "@/lib/documents/photo";
import { renderApplicationCvPdf, renderLetterPdf } from "@/lib/documents/application-pdf";
import { fileName } from "@/lib/documents/style";
import { decidePackage, getPackage, isSentApplication, type ApplicationPackage } from "./package";
import { applicationEmailIn, defaultEmail } from "./email-draft";

export interface SendAccount { id: string; email: string }
export interface SendOptions { accounts: SendAccount[]; to: string; subject: string; body: string; attachments: string[] }

const LEASE_MS = 2 * 60 * 1000;
const validation = (message: string) => new DomainError(message, "validation_failed");

function attachmentNames(pkg: ApplicationPackage) {
  return [fileName("Letter", pkg.cv.person.name, pkg.locale, "pdf"), fileName("CV", pkg.cv.person.name, pkg.locale, "pdf")];
}

/** Composer defaults: sending accounts (status columns only), detected address and a short cover e-mail. */
export async function getSendOptions(pkg: ApplicationPackage): Promise<SendOptions> {
  await requireUserId();
  const client = await createClient();
  const { data } = await client.from("mail_connections").select("id,account_email,status,can_send").eq("status", "active").eq("can_send", true).order("created_at");
  const draft = defaultEmail({ locale: pkg.locale, position: pkg.job.position, salutation: pkg.letter.salutation, senderName: pkg.letter.signature || pkg.cv.person.name, senderContact: pkg.cv.person.contact });
  return {
    accounts: (data ?? []).map((row) => ({ id: row.id as string, email: row.account_email as string })),
    to: applicationEmailIn(pkg.job.summary) ?? "",
    ...draft,
    attachments: attachmentNames(pkg),
  };
}

export const sendInputSchema = z.object({
  accountId: z.uuid(),
  to: z.email().max(320),
  subject: z.string().trim().min(3).max(200).refine((value) => !/[\r\n]/.test(value)),
  body: z.string().trim().min(20).max(6000),
});

const SEND_ERRORS: Record<string, string> = {
  MS_CONSENT_REVOKED: "La autorización de la cuenta caducó. Vuelve a conectarla con permiso de envío.",
  MS_SEND_FORBIDDEN: "Esta cuenta no tiene permiso de envío. Vuelve a conectarla con permiso de envío.",
  MS_SEND_TOO_LARGE: "Los adjuntos superan el tamaño permitido por Outlook.",
  MS_TOKEN_REQUEST_FAILED: "Microsoft no respondió. Inténtalo de nuevo en unos minutos.",
};

/**
 * Sends the reviewed application from the user's own connected mailbox, then records it as sent.
 * Service-role use (owner sign-off 2026-10-17): only to read and rotate the encrypted refresh token of
 * a connection that belongs to the session user and was authorised with Mail.Send.
 */
export async function sendApplicationEmail(packageId: string, input: unknown) {
  z.uuid().parse(packageId);
  const parsed = sendInputSchema.safeParse(input);
  if (!parsed.success) throw validation("Revisa el destinatario, el asunto y el mensaje.");
  const userId = await requireUserId();
  const pkg = await getPackage(packageId);
  if (!pkg) throw validation("Candidatura no disponible.");
  if (pkg.status !== "draft") throw validation("Esta candidatura ya está enviada o descartada.");
  if (isSentApplication(pkg.application?.status)) throw validation("Esta oferta ya está aplicada.");
  if (pkg.gaps.includes(STALE_DOCUMENTS)) throw validation(STALE_DOCUMENTS);
  const issues = postingIssues(pkg.job);
  if (issues.length) throw validation(issues.join(" "));

  const photo = await loadPhoto(pkg.cv.person.photoUrl);
  const recipient = { company: pkg.job.company, location: pkg.job.location, contact: pkg.contact };
  const [letterPdf, cvPdf] = await Promise.all([renderLetterPdf(pkg.letter, pkg.cv, recipient, photo), renderApplicationCvPdf(pkg.cv, photo)]);
  const [letterName, cvName] = attachmentNames(pkg);

  const admin = createAdminClient();
  const { data: row } = await admin.from("mail_connections").select("id,user_id,account_email,refresh_token_enc,status,can_send")
    .eq("id", parsed.data.accountId).eq("user_id", userId).maybeSingle();
  if (!row || row.status !== "active" || !row.can_send) throw validation("Conecta una cuenta de correo con permiso de envío.");
  // Same lease as the mailbox sync: never rotate the refresh token concurrently.
  const { data: claimed } = await admin.from("mail_connections").update({ sync_lease_until: new Date(Date.now() + LEASE_MS).toISOString() })
    .eq("id", row.id).or(`sync_lease_until.is.null,sync_lease_until.lt.${new Date().toISOString()}`).select("id");
  if (!claimed?.length) throw validation("La cuenta se está sincronizando. Inténtalo en un minuto.");
  const account = row.account_email as string;
  try {
    const aad = tokenAad(userId, account);
    const tokens = await refreshTokens(microsoftConfig(), decryptSecret(row.refresh_token_enc as string, aad), SEND_SCOPES);
    await admin.from("mail_connections").update({ refresh_token_enc: encryptSecret(tokens.refreshToken, aad) }).eq("id", row.id);
    await sendMail(tokens.accessToken, {
      to: parsed.data.to, subject: parsed.data.subject, body: parsed.data.body,
      attachments: [
        { name: letterName, contentType: "application/pdf", data: letterPdf },
        { name: cvName, contentType: "application/pdf", data: cvPdf },
      ],
    });
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "";
    throw validation(SEND_ERRORS[code] ?? "No se pudo enviar el correo. No se ha enviado nada; inténtalo de nuevo.");
  } finally {
    await admin.from("mail_connections").update({ sync_lease_until: null }).eq("id", row.id);
  }

  // Sent: record it exactly like a confirmed application (status, date, 7-day follow-up) plus a note.
  try {
    await decidePackage(packageId, "sent");
    const client = await createClient();
    await client.from("notes").insert({ user_id: userId, job_id: pkg.jobId, body: `Enviada por correo desde JobPilot a ${parsed.data.to} (desde ${account}).` });
  } catch {
    throw validation(`Correo enviado a ${parsed.data.to}, pero no se pudo registrar. Márcala como enviada para no perder el seguimiento.`);
  }
  return { to: parsed.data.to, from: account };
}
