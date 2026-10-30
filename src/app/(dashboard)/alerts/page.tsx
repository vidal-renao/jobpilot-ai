
import { applicationHref } from "@/lib/domain/applications/state";
import { getTranslator, getLocale } from "@/lib/i18n/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/domain/shared/auth-context";
import { getSettings } from "@/lib/domain/settings";
import { calendarDate, followUpReminders } from "@/lib/domain/applications/reminders";
import { Icon } from "@/components/ui/icon";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const t = await getTranslator();
  const locale = await getLocale();
  const userId = await requireUserId();
  const client = await createClient();
  const [result, settings] = await Promise.all([
    client.from("applications").select("id,job_id,status,follow_up_date").eq("user_id", userId).not("follow_up_date", "is", null),
    getSettings(),
  ]);
  if (result.error) throw new Error("No se pudieron cargar los avisos.");
  const reminders = followUpReminders(result.data ?? [], calendarDate(new Date(), settings.timezone));
  const ids = [...new Set(reminders.map(item => item.job_id))];
  const jobs = ids.length ? await client.from("jobs").select("id,position").in("id", ids) : { data: [], error: null };
  if (jobs.error) throw new Error("No se pudieron cargar las ofertas de tus avisos.");
  const titles = new Map((jobs.data ?? []).map(job => [job.id, job.position]));

  return <div className="space-y-7">
    <div><p className="mb-2 text-sm font-medium text-blue-700">{t("Mi espacio / Avisos")}</p><h1 className="font-headline text-3xl font-semibold tracking-tight">{t("Tus próximos pasos")}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">{t("Los recordatorios de tus candidaturas, reunidos aquí. Se muestran según la zona horaria de tu cuenta.")}</p></div>
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t("Seguimientos programados")}</h2><Link href="/applications" className="text-sm font-semibold text-blue-700 hover:underline">{t("Gestionar candidaturas →")}</Link></div>
      {reminders.length ? <ul className="mt-6 divide-y divide-slate-100">{reminders.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div><Link href={applicationHref(item.job_id)} className="font-semibold hover:text-blue-700">{titles.get(item.job_id) ?? t("Revisar candidatura")}</Link><p className="mt-1 text-sm text-slate-500">{new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${item.date}T12:00:00Z`))}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.timing === "overdue" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-800"}`}>{item.timing === "overdue" ? t("Fecha pasada · revisar") : item.timing === "today" ? t("Hoy") : t("Próximamente")}</span>
      </li>)}</ul> : <div className="py-12 text-center"><Icon name="notifications" className="mb-4 text-[40px] text-blue-700" aria-hidden /><h3 className="font-semibold">{t("No tienes seguimientos programados")}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{t("Añade una fecha de seguimiento a una candidatura para verla aquí.")}</p><Link href="/applications" className="mt-5 inline-block rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">{t("Ir a mis candidaturas")}</Link></div>}
    </section>
    <aside className="max-w-2xl text-sm leading-6 text-slate-600"><h2 className="font-semibold text-slate-900">{t("Cómo funcionan estos avisos")}</h2><p className="mt-2">{t("Los seguimientos se muestran aquí. Si activas los avisos móviles en Ajustes, también se incluyen en tu resumen diario. No se envían mensajes al empleador automáticamente. Cambia la fecha al completar el seguimiento.")}</p><Link href="/settings" className="mt-2 inline-block font-medium text-blue-700 hover:underline">{t("Revisar mi zona horaria →")}</Link></aside>
  </div>;
}
