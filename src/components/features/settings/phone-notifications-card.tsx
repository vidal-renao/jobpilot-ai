"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Card } from "@/components/ui/card";
import { disablePhoneNotifications, enablePhoneNotifications, testPhoneNotification } from "@/app/(dashboard)/settings/actions";

/** Phone notifications through the free ntfy app: one daily notice with counts, never personal data. */
export function PhoneNotificationsCard({ topic: initial }: { topic: string | null }) {
  const t = useI18n();
  const router = useRouter();
  const [topic, setTopic] = useState(initial);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const run = (action: () => Promise<void>) => start(async () => { setMessage(""); try { await action(); } catch { setMessage("Algo falló. Inténtalo de nuevo."); } });

  return <Card>
    <h2 className="text-lg font-semibold">{t("Avisos en el móvil")}</h2>
    <p className="my-3 text-sm">{t("Un aviso al día con las ofertas nuevas, las respuestas de empresas detectadas en tu correo y los seguimientos pendientes. Llega a través de la app gratuita ntfy y solo contiene números, nunca datos personales.")}</p>
    {message && <p role="status" className="mb-3 text-sm">{t(message)}</p>}
    {!topic ? (
      <button type="button" disabled={pending} className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
        onClick={() => run(async () => { const r = await enablePhoneNotifications(); if (r.success) { setTopic(r.data); router.refresh(); } else setMessage(r.error); })}>
        {t("Activar avisos")}
      </button>
    ) : (
      <div className="flex flex-col gap-3">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>{t("Instala la app ntfy (Android: Google Play / F-Droid · iPhone: App Store).")}</li>
          <li>{t("Pulsa + (Suscribirse), servidor ntfy.sh, y pega este tema:")}</li>
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <code className="break-all rounded border bg-slate-50 px-3 py-2 text-sm">{topic}</code>
          <button type="button" className="rounded border px-3 py-2 text-sm" onClick={() => { void navigator.clipboard?.writeText(topic).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>{copied ? t("Copiado") : t("Copiar")}</button>
        </div>
        <p className="text-xs text-on-surface-variant">{t("Trátalo como una contraseña: quien conozca el tema puede ver los avisos.")}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={pending} className="rounded border px-4 py-2 text-sm" onClick={() => run(async () => { const r = await testPhoneNotification(); setMessage(r.success ? "Aviso de prueba enviado. Revisa tu móvil." : r.error); })}>{t("Enviar aviso de prueba")}</button>
          <button type="button" disabled={pending} className="text-sm underline" onClick={() => run(async () => { const r = await disablePhoneNotifications(); if (r.success) { setTopic(null); router.refresh(); } else setMessage(r.error); })}>{t("Desactivar")}</button>
        </div>
      </div>
    )}
  </Card>;
}
