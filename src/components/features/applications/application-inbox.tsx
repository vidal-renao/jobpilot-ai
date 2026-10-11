"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/ui/button";
import type { InboxCandidate, InboxPackage } from "@/lib/domain/applications/inbox";
import { discardApplication, prepareApplication, prepareApplications, restoreApplication } from "@/app/(dashboard)/applications/package-actions";

interface Props { profileName: string | null; drafts: InboxPackage[]; decided: InboxPackage[]; candidates: InboxCandidate[] }
const LOCALE_LABEL: Record<string, string> = { de: "DE", en: "EN", es: "ES" };

export function ApplicationInbox({ profileName, drafts, decided, candidates }: Props) {
  const t = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const autoRan = useRef(false);
  const auto = candidates.filter((c) => c.auto).map((c) => c.jobId);

  // Daily flow: the best fresh matches get a draft CV + letter as soon as the inbox opens. Never sent.
  useEffect(() => {
    if (autoRan.current || !auto.length) return;
    autoRan.current = true;
    setBusy("auto");
    void prepareApplications(auto).then((result) => {
      setBusy(null);
      if (result.success && result.data.prepared) { setNotice(`${result.data.prepared} ${t("candidaturas preparadas automáticamente para tu revisión.")}`); router.refresh(); }
    });
  }, [auto, router, t]);

  const act = (key: string, action: () => Promise<{ success: boolean; error?: string; data?: unknown }>, then?: (data: unknown) => void) => start(async () => {
    setError(""); setBusy(key);
    const result = await action();
    setBusy(null);
    if (!result.success) { setError(result.error ?? ""); return; }
    if (then) then(result.data); else router.refresh();
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">{t("Bandeja diaria")}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("Candidaturas listas para tu aprobación")}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{t("Las mejores ofertas nuevas reciben un CV y una carta en el idioma del anuncio, hechos con los datos de tu perfil. Tú revisas, descargas y aplicas: JobPilot nunca envía nada sin tu confirmación.")}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Pendientes")}: {drafts.length}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Nuevas con encaje")}: {candidates.length}</span>
          {profileName && <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Perfil activo")}: {profileName}</span>}
          <Link href="/applications" className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 underline">{t("Seguimiento de candidaturas →")}</Link>
        </div>
      </section>
      {busy === "auto" && <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{t("Preparando CV y carta para tus mejores ofertas nuevas…")}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-error p-3 text-sm text-error">{t(error)}</p>}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("Pendientes de tu aprobación")}</h2>
        {!drafts.length && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">{t("No hay candidaturas pendientes. Prepara una desde las ofertas nuevas.")}</p>}
        <div className="grid gap-3 xl:grid-cols-2">
          {drafts.map((pkg) => (
            <article key={pkg.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-semibold text-blue-700">{pkg.company}</p>
                <h3 className="text-lg font-semibold text-slate-950">{pkg.position}</h3>
                <p className="mt-1 text-xs text-slate-500">{t("Documentos en")} {LOCALE_LABEL[pkg.locale] ?? pkg.locale}{pkg.gaps ? ` · ${pkg.gaps} ${t("puntos a revisar")}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/applications/package/${pkg.id}`} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white">{t("Revisar y enviar")}</Link>
                <Link href={`/applications/package/${pkg.id}`} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">{t("Editar")}</Link>
                <Button variant="ghost" disabled={pending} onClick={() => act(pkg.id, () => discardApplication(pkg.id))}>{busy === pkg.id ? "…" : t("Descartar")}</Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{t("Nuevas ofertas con encaje")}</h2>
          {candidates.length > 0 && <Button variant="secondary" disabled={pending || busy !== null} onClick={() => act("top", () => prepareApplications(candidates.slice(0, 5).map((c) => c.jobId)), (data) => { const d = data as { prepared: number }; setNotice(`${d.prepared} ${t("candidaturas preparadas para tu revisión.")}`); router.refresh(); })}>{busy === "top" ? t("Preparando…") : t("Preparar las 5 mejores")}</Button>}
        </div>
        {!candidates.length && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">{t("No hay ofertas nuevas con encaje para tu perfil activo.")}</p>}
        <div className="grid gap-3 xl:grid-cols-2">
          {candidates.map((c) => (
            <article key={c.jobId} className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-blue-700">{c.company}</p>
                <h3 className="font-semibold text-slate-950">{c.position}</h3>
                <p className="mt-1 text-xs text-slate-500">{c.location} · {t(c.recommendation)} · {c.whyMatch}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" disabled={pending || busy !== null} onClick={() => act(c.jobId, () => prepareApplication(c.jobId), (id) => router.push(`/applications/package/${id as string}`))}>{busy === c.jobId ? t("Preparando…") : t("Preparar candidatura")}</Button>
                  {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="rounded-md px-3 py-2 text-sm font-semibold text-blue-700 underline">{t("Ver oferta ↗")}</a>}
                </div>
              </div>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-base font-bold text-white">{c.score}%</div>
            </article>
          ))}
        </div>
      </section>

      {decided.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{t("Decididas en los últimos 14 días")}</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {decided.map((pkg) => (
              <li key={pkg.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-medium">{pkg.position}</p><p className="text-xs text-slate-500">{pkg.company} · {pkg.status === "sent" ? t("Enviada") : t("Descartada")}</p></div>
                <div className="flex gap-2">
                  <Link href={`/applications/package/${pkg.id}`} className="text-sm font-semibold text-blue-700 underline">{t("Abrir")}</Link>
                  {pkg.status === "discarded" && <button type="button" disabled={pending} onClick={() => act(pkg.id, () => restoreApplication(pkg.id))} className="text-sm text-slate-600 underline">{t("Recuperar")}</button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
