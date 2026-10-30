import Link from "next/link";
import { loadResponses } from "@/lib/domain/applications/responses";
import { applicationHref } from "@/lib/domain/applications/state";
import { getLocale,getTranslator } from "@/lib/i18n/server";
import { getSettings } from "@/lib/domain/settings";
import { MailEventReview } from "@/components/features/applications/mail-event-review";
import { MailboxSync } from "@/components/features/applications/mailbox-sync";
import { safeOutlookLink } from "@/lib/integrations/microsoft/graph";
export const dynamic="force-dynamic";
const labels: Record<string,string>={sent:"Candidatura enviada",received:"Candidatura recibida",interview:"Invitación a entrevista",rejected:"Respuesta negativa"};
export default async function ResponsesPage({searchParams}:{searchParams:Promise<{kind?:string;mailbox?:string}>}) {
 const filters=await searchParams;
 const [data,t,locale,settings]=await Promise.all([loadResponses(),getTranslator(),getLocale(),getSettings()]);
 const visible=data.events.filter(event=>(!filters.kind || event.kind===filters.kind) && (!filters.mailbox || event.mailbox_email===filters.mailbox));
 const counts=(kind:string)=>data.events.filter(event=>event.kind===kind && !event.needsReview).length;
 return <div className="space-y-6">
  <header><p className="text-sm font-medium text-blue-700">{t("Tu búsqueda / Respuestas")}</p><h1 className="mt-2 text-3xl font-semibold">{t("Las empresas te responden aquí")}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">{t("Invitaciones, rechazos y confirmaciones, junto a la candidatura a la que pertenecen.")}</p></header>
  <MailboxSync enabled={data.enabled} connected={data.connections.some(account=>account.status==="active")} />
  <section aria-label={t("Cuentas conectadas")} className="flex flex-wrap gap-3">{data.connections.map(account=><div key={account.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"><p className="break-all font-medium">{account.account_email}</p><p className="mt-1 text-xs text-slate-500">{t(account.status==="revoked" ? "Autorización caducada: vuelve a conectar" : account.last_error ? "La última lectura tuvo un error" : "Conectada")}</p></div>)}</section>
  <div className="grid grid-cols-3 gap-3">{["interview","rejected","received"].map(kind=><div key={kind} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-2xl font-semibold">{counts(kind)}</p><p className="mt-1 text-xs text-slate-600">{t(labels[kind])}</p></div>)}</div>
  <p className="text-xs leading-5 text-slate-500">{t("Los contadores excluyen los vínculos pendientes de revisión.")}</p>
  <p className="text-xs leading-5 text-slate-500">{t("Se muestran hasta 200 mensajes detectados. Si no podemos identificar la candidatura con claridad, no cambiamos su estado. Revisa también tu correo original.")}</p>
  <form className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"><label className="flex flex-col gap-1 text-sm">{t("Tipo de respuesta")}<select name="kind" defaultValue={filters.kind ?? ""} className="rounded-lg border border-slate-300 p-2"><option value="">{t("Todas")}</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></label><label className="flex min-w-0 flex-col gap-1 text-sm">{t("Cuenta de origen")}<select name="mailbox" defaultValue={filters.mailbox ?? ""} className="max-w-full rounded-lg border border-slate-300 p-2"><option value="">{t("Todas")}</option>{data.connections.map(account=><option key={account.id} value={account.account_email}>{account.account_email}</option>)}</select></label><button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">{t("Filtrar")}</button><Link href="/responses" className="px-3 py-2 text-sm text-blue-700 underline">{t("Limpiar filtros")}</Link></form>
  {visible.length ? <section aria-label={t("Respuestas de empresas")} className="space-y-3">{visible.map(event=>{
   const url=safeOutlookLink(event.web_url ?? "");
   return <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-medium text-blue-700">{event.needsReview ? t("Asociación anterior sin confirmar") : event.company}</p><h2 className="mt-1 text-lg font-semibold">{event.needsReview ? event.subject || t("Correo pendiente de revisar") : event.position}</h2></div><span className={"rounded-full px-3 py-1 text-xs font-semibold " + (event.kind==="interview" ? "bg-emerald-50 text-emerald-800" : event.kind==="rejected" ? "bg-slate-100 text-slate-700" : "bg-blue-50 text-blue-800")}>{t(event.needsReview ? "Pendiente de revisión" : labels[event.kind] ?? event.kind)}</span></div>
    <p className="mt-2 text-xs text-slate-500">{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",timeZone:settings.timezone}).format(new Date(event.occurred_at))}</p>
    {event.subject && <p className="mt-3 break-words font-medium">{event.subject}</p>}
    {(event.sender || event.mailbox_email) && <p className="mt-1 break-all text-xs text-slate-500">{event.sender} · {t("Cuenta de origen")}: {event.mailbox_email}</p>}
    {event.body_text ? <details className="mt-3"><summary className="cursor-pointer rounded py-2 text-sm font-semibold text-blue-700">{t("Leer mensaje")}</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{event.body_text}</p></details> : <p className="mt-3 text-xs text-slate-500">{t("Este registro solo conserva el tipo de respuesta. Activa la copia de texto para importar los mensajes disponibles.")}</p>}
    <MailEventReview eventId={event.id} kind={event.kind} needsReview={event.needsReview} candidates={data.candidates}/>
    <div className="mt-4 flex flex-wrap gap-4">{!event.needsReview && <Link href={applicationHref(event.job_id)} className="text-sm font-semibold text-blue-700 underline">{t("Ver candidatura")}</Link>}{url && <a href={url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-blue-700 underline">{t("Abrir correo original")}</a>}</div>
   </article>;
  })}</section> : <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center"><h2 className="font-semibold">{t(data.events.length ? "No hay respuestas con estos filtros" : "Todavía no hay respuestas detectadas")}</h2><p className="mt-2 text-sm text-slate-600">{t("Conecta tu correo y actualiza la lectura. Las respuestas se vinculan solo a las candidaturas que has registrado.")}</p></section>}
 </div>;
}
