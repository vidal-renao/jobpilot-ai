"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/ui/button";
import { confirmApplicationSent, discardApplication, sendApplication } from "@/app/(dashboard)/applications/package-actions";
import type { SendOptions } from "@/lib/domain/applications/send";

type Props = { packageId: string; jobUrl: string | null; options: SendOptions; letterDirty: boolean };

const field = "w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20";

function MailIcon() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6.5 8.5 6.5 8.5-6.5" /></svg>;
}
function WebIcon() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.7 5.7 3.7 9s-1.2 6.3-3.7 9c-2.5-2.7-3.7-5.7-3.7-9S9.5 5.7 12 3Z" /></svg>;
}
function FileIcon() {
  return <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>;
}

/**
 * Two ways to apply, both explicit: send the reviewed e-mail with CV + letter from the user's own
 * mailbox, or apply on the employer's site and confirm afterwards. Nothing is sent automatically.
 */
export function SendPanel({ packageId, jobUrl, options, letterDirty }: Props) {
  const t = useI18n();
  const router = useRouter();
  const hasAccount = options.accounts.length > 0;
  const [channel, setChannel] = useState<"email" | "web">(!jobUrl || (hasAccount && options.to) ? "email" : "web");
  const [accountId, setAccountId] = useState(options.accounts[0]?.id ?? "");
  const [to, setTo] = useState(options.to);
  const [subject, setSubject] = useState(options.subject);
  const [body, setBody] = useState(options.body);
  const [reviewing, setReviewing] = useState(false);
  const [askSent, setAskSent] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, start] = useTransition();
  const [tried, setTried] = useState(false);
  const validEmail = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(to.trim());
  // What still blocks the review, shown next to the button instead of a silently disabled button.
  const missing = [
    !validEmail && (to.trim() ? "El correo del destinatario no es válido." : "Falta el correo del destinatario (campo «Para»)."),
    subject.trim().length < 3 && "Falta el asunto.",
    body.trim().length < 20 && "El mensaje es demasiado corto.",
    letterDirty && "Guarda la carta antes de enviar para adjuntar la versión correcta.",
  ].filter((item): item is string => Boolean(item));
  const ready = hasAccount && missing.length === 0;
  const fromEmail = options.accounts.find((account) => account.id === accountId)?.email ?? "";
  const connectHref = `/api/integrations/microsoft/connect?send=1&returnTo=${encodeURIComponent(`/applications/package/${packageId}`)}`;

  const act = (action: () => Promise<{ success: boolean; error?: string }>, ok: string) => start(async () => {
    setError(""); setSuccess("");
    const result = await action();
    if (!result.success) { setError(result.error ?? ""); return; }
    setSuccess(ok); setReviewing(false); setAskSent(false);
    router.refresh();
  });

  const tab = (value: "email" | "web", label: string, hint: string, icon: React.ReactNode) => (
    <button type="button" role="tab" aria-selected={channel === value} onClick={() => { setChannel(value); setReviewing(false); setError(""); }}
      className={`flex flex-1 items-start gap-3 rounded-xl border p-3 text-left transition ${channel === value ? "border-secondary bg-surface-container-low ring-2 ring-secondary/20" : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low"}`}>
      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${channel === value ? "bg-secondary text-on-secondary" : "bg-surface-container text-on-surface-variant"}`}>{icon}</span>
      <span><span className="block font-semibold text-on-surface">{label}</span><span className="block text-xs text-on-surface-variant">{hint}</span></span>
    </button>
  );

  return (
    <section aria-labelledby="send-title" className="flex flex-col gap-4">
      <div>
        <h2 id="send-title" className="text-title-md font-semibold text-on-surface">{t("Enviar candidatura")}</h2>
        <p className="text-body-sm text-on-surface-variant">{t("Elige cómo enviarla. Nada sale de JobPilot sin tu confirmación.")}</p>
      </div>

      <div role="tablist" aria-label={t("Forma de envío")} className="flex flex-col gap-2 sm:flex-row">
        {tab("email", t("Enviar por correo"), t("Desde tu Outlook, con carta y CV adjuntos"), <MailIcon />)}
        {tab("web", t("Web del empleador"), t("Aplica en su portal y confírmalo aquí"), <WebIcon />)}
      </div>

      {channel === "email" && (
        !hasAccount ? (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-4">
            <p className="font-semibold text-on-surface">{t("Conecta tu cuenta de correo para enviar desde JobPilot")}</p>
            <p className="text-body-sm text-on-surface-variant">{t("Microsoft te pedirá permiso para enviar correos en tu nombre. Solo se usa cuando pulsas «Enviar ahora» y puedes retirarlo cuando quieras.")}</p>
            <a href={connectHref} className="self-start rounded-lg bg-secondary px-4 py-2.5 text-body-sm font-semibold text-on-secondary hover:opacity-90">{t("Conectar Outlook con permiso de envío")}</a>
          </div>
        ) : !reviewing ? (
          <form className="flex flex-col gap-3" noValidate onSubmit={(event) => { event.preventDefault(); setTried(true); if (ready) setReviewing(true); }}>
            {!options.to && (
              <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-body-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
                <span>{t(jobUrl ? "Esta oferta no indica un correo de candidatura: normalmente se aplica en el portal. Escribe el correo de la empresa si lo conoces." : "La oferta no indica un correo de candidatura. Escribe el correo de la empresa si lo conoces.")}</span>
                {jobUrl && <button type="button" onClick={() => { setChannel("web"); setTried(false); }} className="shrink-0 rounded-lg bg-white px-3 py-1.5 font-semibold text-secondary ring-1 ring-amber-200 hover:bg-amber-100">{t("Aplicar en la web")}</button>}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">{t("De")}
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
                  {options.accounts.map((account) => <option key={account.id} value={account.id}>{account.email}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
                <span>{t("Para")}{options.to && to === options.to ? <span className="ml-1 text-emerald-700">· {t("detectado en la oferta")}</span> : null}</span>
                <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} placeholder="bewerbung@empresa.ch" className={`${field} ${tried && !validEmail ? "border-error ring-2 ring-error/20" : ""}`} aria-invalid={(tried || to.length > 0) && !validEmail} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">{t("Asunto")}
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${field} font-semibold`} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">{t("Mensaje")}
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={13} className={`${field} leading-6`} />
            </label>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-on-surface-variant">{t("Adjuntos")}</span>
              <ul className="flex flex-wrap gap-2">
                {options.attachments.map((name, index) => (
                  <li key={name}>
                    <a href={`/api/packages/${packageId}/${index === 0 ? "letter.pdf" : "cv.pdf"}`} className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low">
                      <FileIcon />{name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            {tried && missing.length > 0 && (
              <ul role="alert" className="list-disc rounded-lg bg-error-container/40 py-2 pl-8 pr-3 text-body-sm text-error">
                {missing.map((item) => <li key={item}>{t(item)}</li>)}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="ai-action" disabled={pending}>{t("Revisar envío")}</Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900">{t("Confirma el envío")}</p>
            <dl className="grid gap-1 text-body-sm text-amber-950 sm:grid-cols-[auto_1fr] sm:gap-x-4">
              <dt className="font-medium">{t("De")}</dt><dd className="break-all">{fromEmail}</dd>
              <dt className="font-medium">{t("Para")}</dt><dd className="break-all">{to.trim()}</dd>
              <dt className="font-medium">{t("Asunto")}</dt><dd>{subject.trim()}</dd>
              <dt className="font-medium">{t("Adjuntos")}</dt><dd>{options.attachments.join(" · ")}</dd>
            </dl>
            <p className="text-xs text-amber-900">{t("Se enviará desde tu cuenta y quedará en Enviados. La candidatura se registrará como «Aplicado» con seguimiento en 7 días.")}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ai-action" disabled={pending} onClick={() => act(() => sendApplication(packageId, { accountId, to: to.trim(), subject: subject.trim(), body }), `${t("Candidatura enviada a")} ${to.trim()}.`)}>
                {pending ? t("Enviando…") : t("Enviar ahora")}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => setReviewing(false)}>{t("Editar")}</Button>
            </div>
          </div>
        )
      )}

      {channel === "web" && (
        !askSent ? (
          <div className="flex flex-col gap-3">
            <p className="text-body-sm text-on-surface-variant">{t("Descarga el CV y la carta y aplica en la web del empleador.")}</p>
            <div className="flex flex-wrap items-center gap-2">
              {jobUrl && (
                <a href={jobUrl} target="_blank" rel="noreferrer" onClick={() => setAskSent(true)} aria-disabled={letterDirty}
                  className={`inline-flex items-center justify-center rounded-lg bg-secondary px-4 py-2.5 text-body-sm font-semibold text-on-secondary transition hover:opacity-90 ${letterDirty ? "pointer-events-none opacity-50" : ""}`}>
                  {t("Aplicar en la web del empleador ↗")}
                </a>
              )}
              <button type="button" onClick={() => setAskSent(true)} className="text-body-sm font-medium text-secondary underline-offset-2 hover:underline">
                {t(jobUrl ? "¿La enviaste por otra vía (correo, portal)? Regístrala aquí" : "Registrar que ya la envié")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-body-sm font-medium text-amber-900">{t("¿Has enviado ya la candidatura al empleador? Se registrará como «Aplicado» con seguimiento en 7 días.")}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={pending} onClick={() => act(() => confirmApplicationSent(packageId), t("Registrada como enviada."))}>{t("Sí, la he enviado")}</Button>
              <Button variant="ghost" disabled={pending} onClick={() => setAskSent(false)}>{t("Todavía no")}</Button>
            </div>
          </div>
        )
      )}

      {success && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-body-sm font-medium text-emerald-800">{success}</p>}
      {error && <p role="alert" className="rounded-lg bg-error-container/50 px-3 py-2 text-body-sm text-error">{t(error)}</p>}

      <div className="border-t border-outline-variant pt-3">
        <Button variant="ghost" disabled={pending} onClick={() => act(() => discardApplication(packageId), t("Candidatura descartada."))}>{t("Descartar esta candidatura")}</Button>
      </div>
    </section>
  );
}
