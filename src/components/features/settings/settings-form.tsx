"use client";
import { useI18n } from "@/lib/i18n/provider";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSettings, signOutCurrentSession } from "@/app/(dashboard)/settings/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/sections/section-header";
import type { AccountSettings } from "@/lib/validations/settings";
export function SettingsForm({ initial, email, confirmed }: { initial: AccountSettings; email: string; confirmed: boolean }) {
  const t = useI18n();
  const [timezone, setTimezone] = useState(initial.timezone);
  const [sort, setSort] = useState(initial.job_sort);
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <div className="flex flex-col gap-6">
    <SectionHeader title={t("Ajustes")} description={t("Tu cuenta, tus preferencias de búsqueda y el control de tus datos.")} />
    <Card><h2 className="text-lg font-semibold">{t("Cuenta y seguridad")}</h2>
      <p className="mt-3 break-all">{email}</p><p className="text-sm text-on-surface-variant">{confirmed ? t("Correo confirmado") : t("Correo pendiente de confirmación")}</p>
      <div className="mt-4 flex flex-wrap gap-4"><Link href="/profile" className="text-secondary underline">{t("Editar datos personales")}</Link><Link href="/forgot-password" className="text-secondary underline">{t("Cambiar o recuperar contraseña")}</Link></div>
      <p className="mt-3 text-sm text-on-surface-variant">{t("El correo de contacto del CV se edita en tu perfil; no cambia el correo de acceso.")}</p>
    </Card>
    <Card><h2 className="text-lg font-semibold">{t("Preferencias de la aplicación")}</h2>
      <form className="mt-4 grid gap-4" onSubmit={(event) => { event.preventDefault(); startTransition(async () => {
        try { const result = await updateSettings({ timezone, job_sort: sort }); setFeedback(result.success ? "Preferencias guardadas." : result.error); }
        catch { setFeedback("No se pudieron guardar. Inténtalo de nuevo."); }
      }); }}>
        <label className="grid min-w-0 gap-2">{t("Zona horaria")}<select className="min-w-0 w-full max-w-full rounded border p-3" value={timezone} onChange={(e) => setTimezone(e.target.value as AccountSettings["timezone"])}>
          {["Europe/Zurich", "Europe/Vienna", "Europe/Madrid", "Europe/London", "UTC"].map((zone) => <option key={zone}>{zone}</option>)}
        </select><span className="text-sm text-on-surface-variant">{t("Se aplica a las horas de recopilación y actividad.")}</span></label>
        <label className="grid min-w-0 gap-2">{t("Orden inicial de las ofertas")}<select className="min-w-0 w-full max-w-full rounded border p-3" value={sort} onChange={(e) => setSort(e.target.value as AccountSettings["job_sort"])}>
          <option value="recent">{t("Más recientes primero")}</option><option value="skills">{t("Mayor coincidencia de habilidades")}</option>
        </select></label>
        <div><Button type="submit" loading={pending}>{t("Guardar preferencias")}</Button></div>
      </form>
    </Card>
    <Card><h2 className="text-lg font-semibold">{t("Tus datos")}</h2><p className="my-3 text-sm">{t("Descarga tus datos y las versiones de CV guardadas en un archivo JSON. Los documentos originales se descargan desde Documentos.")}</p>
      <div className="flex flex-wrap gap-4"><a href="/api/account/export" className="text-secondary underline">{t("Exportar mis datos")}</a><Link href="/documents" className="text-secondary underline">{t("Gestionar documentos")}</Link><Link href="/profile/sources" className="text-secondary underline">{t("Consultar fuentes de mi perfil")}</Link></div>
      <p className="mt-3 text-sm text-on-surface-variant">{t("Al retirar un documento o CV se archiva en tu cuenta. No se realiza un borrado definitivo automático.")}</p>
    </Card>
    <Card><h2 className="text-lg font-semibold">{t("Sesión")}</h2><p className="my-3 text-sm">{t("Cierra la sesión de este navegador al terminar, especialmente en un equipo compartido.")}</p>
      <Button disabled={pending} onClick={() => startTransition(async () => {
        try { const result = await signOutCurrentSession(); if (!result.success) { setFeedback(result.error); return; } router.replace("/login"); router.refresh(); }
        catch { setFeedback("No se pudo cerrar la sesión."); }
      })}>{t("Cerrar sesión")}</Button>
    </Card>
    {feedback && <p role="status" className="min-w-0 w-full max-w-full rounded border p-3">{t(feedback)}</p>}
  </div>;
}
