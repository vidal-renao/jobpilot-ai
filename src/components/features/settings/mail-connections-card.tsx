"use client";
import { useI18n, useLocale } from "@/lib/i18n/provider";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disconnectMailbox } from "@/app/(dashboard)/settings/actions";
import { Card } from "@/components/ui/card";
import type { MailConnection } from "@/lib/domain/mail-connections";

const STATUS_MESSAGES: Record<string, string> = {
  connected: "Cuenta conectada. Las alertas se leerán en la próxima recopilación diaria.",
  send_connected: "Cuenta conectada con permiso de envío: ya puedes enviar candidaturas desde JobPilot.",
  denied: "Has cancelado la autorización en Microsoft.",
  invalid: "La autorización caducó o no es válida. Inténtalo de nuevo.",
  error: "Microsoft no completó la conexión. Inténtalo de nuevo en unos minutos.",
};

export function MailConnectionsCard({ connections, status, timezone }: { connections: MailConnection[]; status: string | null; timezone: string }) {
  const t = useI18n(); const locale = useLocale();
  const [message, setMessage] = useState(status ? STATUS_MESSAGES[status] ?? "" : "");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <Card>
    <h2 className="text-lg font-semibold">{t("Outlook y Hotmail")}</h2>
    <a href="/responses" className="mt-2 inline-block text-sm font-semibold text-blue-700 underline">{t("Ver respuestas de empresas")} →</a>
    <p className="my-3 text-sm">{t("Conecta tu Outlook o Hotmail. JobPilot lee una vez al día las alertas de jobs.ch, jobup.ch, Indeed, LinkedIn, Job-Room y Ostjob, y las respuestas de las empresas a las que has aplicado (también tus envíos de candidaturas) para actualizar el estado. Por defecto guarda las ofertas y el tipo de respuesta. En Respuestas puedes activar una copia privada del asunto y texto de los mensajes relacionados con tus candidaturas. Acceso de solo lectura, revocable en cualquier momento.")}</p>
    <p className="mb-3 text-xs text-on-surface-variant">{t("Opcional: con el permiso de envío, JobPilot puede enviar desde tu cuenta una candidatura que tú revisas y confirmas. Nunca envía nada sin tu confirmación.")}</p>
    {message && <p role="status" className="mb-3 text-sm">{t(message)}</p>}
    <ul className="mb-4 grid gap-2">
      {connections.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
        <span className="min-w-0 break-all">{c.account_email}{c.can_send && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{t("Envía candidaturas")}</span>}
          {c.last_error && <span className="block text-xs text-red-700">{t("La última lectura tuvo un error")}</span>}
          <span className="block text-sm text-on-surface-variant">{c.status === "revoked" ? t("Autorización caducada: vuelve a conectar") : c.last_synced_at ? `${t("Última lectura")}: ${new Date(c.last_synced_at).toLocaleString(locale, { timeZone: timezone })}` : t("Pendiente de la primera lectura")}</span>
        </span>
        <button type="button" disabled={pending} className="text-sm underline" onClick={() => startTransition(async () => {
          try { const r = await disconnectMailbox(c.id); setMessage(r.success ? "Cuenta desconectada." : r.error); router.refresh(); } catch { setMessage("No se pudo desconectar la cuenta."); }
        })}>{t("Desconectar")}</button>
      </li>)}
    </ul>
    <div className="flex flex-wrap items-center gap-3">
    {connections.some((c) => c.status === "active") && <button type="button" disabled={pending} className="rounded border px-4 py-2" onClick={() => startTransition(async () => {
      setMessage("Leyendo tus alertas… puede tardar hasta un minuto.");
      try {
        const response = await fetch("/api/integrations/microsoft/sync", { method: "POST" });
        const body = await response.json() as { alerts?: number; written?: number; errors?: number; error?: string };
        if (!response.ok) setMessage(body.error ?? "No se pudo leer el correo.");
        else setMessage(`${t("Lectura completada")}: ${body.alerts ?? 0} ${t("alertas")}, ${body.written ?? 0} ${t("ofertas guardadas")}${body.errors ? ` · ${body.errors} ${t("cuentas con error")}` : ""}.`);
        router.refresh();
      } catch { setMessage("No se pudo leer el correo."); }
    })}>{pending ? t("Leyendo…") : t("Leer ahora")}</button>}
    <a href="/api/integrations/microsoft/connect" className="inline-block rounded bg-primary px-4 py-2 text-on-primary">{connections.length ? t("Conectar otra cuenta") : t("Conectar Outlook / Hotmail")}</a>
    <a href="/api/integrations/microsoft/connect?send=1" className="inline-block rounded border px-4 py-2">{t("Conectar cuenta para enviar candidaturas")}</a>
    </div>
  </Card>;
}
