"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useI18n, useLocale } from "@/lib/i18n/provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ApplicationPackage } from "@/lib/domain/applications/package";
import type { Letter } from "@/lib/domain/applications/letter";
import type { SendOptions } from "@/lib/domain/applications/send";
import { SendPanel } from "./send-panel";
import { STALE_DOCUMENTS, postingIssues } from "@/lib/domain/jobs/quality";
import { correctOffer, rebuildApplication, restoreApplication, updateContact, updateLetter } from "@/app/(dashboard)/applications/package-actions";

const LOCALES = [{ value: "de", label: "Deutsch" }, { value: "en", label: "English" }, { value: "es", label: "Español" }] as const;
const DETECTED: Record<string, string> = { de: "alemán", en: "inglés", es: "español", fr: "francés (documentos en inglés)", it: "italiano (documentos en inglés)" };
const STATUS: Record<ApplicationPackage["status"], string> = { draft: "Pendiente de tu aprobación", sent: "Enviada", discarded: "Descartada" };

export function PackageWorkspace({ pkg, profiles, sendOptions }: { pkg: ApplicationPackage; profiles: { id: string; name: string }[]; sendOptions: SendOptions }) {
  const t = useI18n();
  const uiLocale = useLocale();
  const router = useRouter();
  const [letter, setLetter] = useState<Letter>(pkg.letter);
  const [locale, setLocale] = useState(pkg.locale);
  const [profileId, setProfileId] = useState(pkg.profileId);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [contactGender, setContactGender] = useState<"f" | "m" | "x">(pkg.contact?.gender ?? "x");
  const [contactName, setContactName] = useState(pkg.contact?.name ?? "");
  const [pending, start] = useTransition();
  const draft = pkg.status === "draft";
  // Sent outside this package (tracker, mailbox, portal): nothing left to confirm or discard.
  const applied = ["applied", "interview", "rejected", "offer"].includes(pkg.application?.status ?? "");
  const [position, setPosition] = useState(pkg.job.position);
  const [company, setCompany] = useState(pkg.job.company ?? "");
  const identityIssues = postingIssues(pkg.job);
  const dirty = JSON.stringify(letter) !== JSON.stringify(pkg.letter);
  const optionsChanged = locale !== pkg.locale || profileId !== pkg.profileId;

  const run = (action: () => Promise<{ success: boolean; error?: string }>, ok: string) => start(async () => {
    setError(""); setMessage("");
    const result = await action();
    if (!result.success) { setError(result.error ?? ""); return; }
    setMessage(ok);
    router.refresh();
  });
  const reopen = () => run(() => restoreApplication(pkg.id), t("Vuelve a ser un borrador. Se ha quitado «Aplicado» y el seguimiento."));
  const setParagraph = (index: number, value: string) => setLetter((current) => ({ ...current, paragraphs: current.paragraphs.map((p, i) => (i === index ? value : p)) }));
  const download = (doc: string) => `/api/packages/${pkg.id}/${doc}`;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/applications/inbox" className="text-body-sm text-secondary underline">← {t("Bandeja de candidaturas")}</Link>
      <header className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-body-sm font-semibold text-secondary">{pkg.job.company ?? t("Empresa no indicada")}</p>
          <h1 className="text-headline-md font-bold text-on-surface">{pkg.job.position}</h1>
          <p className="text-body-sm text-on-surface-variant">{pkg.job.location} · {t("Perfil")}: {pkg.profileName} · {t("Idioma detectado")}: {t(DETECTED[pkg.detectedLocale ?? "de"])}</p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${draft && !applied ? "bg-amber-50 text-amber-800" : pkg.status === "sent" || applied ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{t(applied ? "Oferta aplicada" : STATUS[pkg.status])}</span>
          {pkg.job.url && <a href={pkg.job.url} target="_blank" rel="noreferrer" className="text-body-sm font-semibold text-secondary underline">{t("Abrir oferta ↗")}</a>}
        </div>
      </header>

      <ol aria-label={t("Pasos de la candidatura")} className="grid grid-cols-3 gap-2 text-center text-sm"><li className="rounded-xl bg-blue-50 p-3 font-semibold text-blue-800">{t("1. Revisa la oferta")}</li><li className="rounded-xl bg-blue-50 p-3 font-semibold text-blue-800">{t("2. Revisa tus documentos")}</li><li className="rounded-xl bg-blue-50 p-3 font-semibold text-blue-800">{t("3. Confirma el envío")}</li></ol>
      {identityIssues.length > 0 && <Card><h2 className="font-semibold text-amber-900">{t("Corrige los datos de esta oferta")}</h2><p className="mt-2 text-sm">{t("El título o la empresa parecen un encabezado de la página. Revisa el anuncio original antes de usar estos documentos.")}</p>
      {pkg.job.owned && draft && !applied ? <div className="mt-4 flex flex-col gap-3"><label className="text-sm">{t("Puesto")}<input className="mt-1 block w-full rounded-lg border p-3" value={position} maxLength={200} onChange={e=>setPosition(e.target.value)}/></label><label className="text-sm">{t("Empresa")}<input className="mt-1 block w-full rounded-lg border p-3" value={company} maxLength={300} onChange={e=>setCompany(e.target.value)}/></label><Button disabled={pending || postingIssues({position,company}).length>0} onClick={()=>run(()=>correctOffer(pkg.jobId,position,company),t("Datos corregidos. Regenera los documentos para actualizar el puesto y la empresa."))}>{t("Guardar datos de la oferta")}</Button></div> : <Link href="/jobs" className="mt-3 inline-block underline">{t("Volver a las ofertas")}</Link>}</Card>}

      {pkg.gaps.length > 0 && (
        <Card>
          <p className="font-semibold text-on-surface">{t("Revisa antes de enviar")}</p>
          <ul className="mt-2 list-disc pl-5 text-body-sm text-on-surface-variant">{pkg.gaps.map((gap) => <li key={gap}>{t(gap)}</li>)}</ul>
        </Card>
      )}

      <Card>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="flex flex-col gap-1 text-body-sm">{t("Idioma de los documentos")}
            <select value={locale} onChange={(e) => setLocale(e.target.value as typeof locale)} disabled={!draft || pending} className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2">
              {LOCALES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-body-sm">{t("Perfil profesional")}
            <select value={profileId} onChange={(e) => setProfileId(e.target.value)} disabled={!draft || pending} className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2">
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <Button variant="secondary" disabled={!draft || pending || identityIssues.length > 0} onClick={() => run(() => rebuildApplication(pkg.jobId, { locale, profileId, resetLetter: optionsChanged }), t("Documentos regenerados con tus datos actuales."))}>
            {optionsChanged ? t("Aplicar y regenerar") : t("Regenerar con mis datos actuales")}
          </Button>
        </div>
        {pkg.letterEdited && <p className="mt-2 text-body-sm text-on-surface-variant">{t("Tu carta editada se conserva al regenerar, salvo que cambies de idioma o de perfil.")}</p>}
      </Card>

      <Card>
        <p className="font-semibold text-on-surface">{t("Descargar")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="rounded-md bg-primary px-4 py-2 text-body-sm font-semibold text-on-primary" href={download("cv.pdf")}>CV · PDF</a>
          <a className="rounded-md border border-outline-variant px-4 py-2 text-body-sm font-semibold" href={download("cv.docx")}>CV · DOCX</a>
          <a className="rounded-md bg-primary px-4 py-2 text-body-sm font-semibold text-on-primary" href={download("letter.pdf")}>{t("Carta")} · PDF</a>
          <a className="rounded-md border border-outline-variant px-4 py-2 text-body-sm font-semibold" href={download("letter.docx")}>{t("Carta")} · DOCX</a>
        </div>
        {dirty && <p className="mt-2 text-body-sm text-amber-700">{t("Guarda la carta para que las descargas incluyan tus cambios.")}</p>}
      </Card>

      <section className="grid gap-5 xl:grid-cols-2">
        <Card>
          <p className="font-semibold text-on-surface">{t("Carta de presentación")}</p>
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-outline-variant p-3">
            <p className="text-body-sm font-medium text-on-surface">{t("Persona de contacto")}{pkg.contact?.source === "ad" ? ` · ${t("detectada en el anuncio")}` : ""}</p>
            <p className="text-xs text-on-surface-variant">{t("Si sabes quién publicó la oferta, el saludo se dirige a esa persona. Si no, se usa el saludo genérico.")}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select aria-label={t("Tratamiento")} value={contactGender} disabled={!draft} onChange={(e) => setContactGender(e.target.value as "f" | "m" | "x")} className="rounded-md border border-outline-variant px-3 py-2 text-body-sm">
                <option value="f">{t("Sra. / Frau / Ms")}</option><option value="m">{t("Sr. / Herr / Mr")}</option><option value="x">{t("Sin tratamiento")}</option>
              </select>
              <input aria-label={t("Nombre y apellido")} placeholder={t("Nombre y apellido")} value={contactName} disabled={!draft} onChange={(e) => setContactName(e.target.value)} className="min-w-0 flex-1 rounded-md border border-outline-variant px-3 py-2 text-body-sm" />
              {draft && <Button variant="secondary" disabled={pending || contactName.trim().length < 2} onClick={() => run(() => updateContact(pkg.id, { gender: contactGender, name: contactName.trim() }), t("Saludo actualizado."))}>{t("Aplicar al saludo")}</Button>}
              {draft && pkg.contact && <Button variant="ghost" disabled={pending} onClick={() => { setContactName(""); run(() => updateContact(pkg.id, null), t("Saludo genérico restaurado.")); }}>{t("Quitar")}</Button>}
            </div>
            {pkg.contact && (pkg.contact.role || pkg.contact.phone) && <p className="text-xs text-on-surface-variant">{[pkg.contact.name, pkg.contact.role, pkg.contact.phone].filter(Boolean).join(" · ")}</p>}
            {pkg.contact?.jobContact && <p className="text-xs text-on-surface-variant">{t("Preguntas sobre el puesto")}: {[pkg.contact.jobContact.name, pkg.contact.jobContact.role, pkg.contact.jobContact.phone].filter(Boolean).join(" · ")}</p>}
          </div>
          <label className="mt-3 flex flex-col gap-1 text-body-sm font-medium text-on-surface">
            {t("Dirección de la empresa")}
            <span className="text-xs font-normal text-on-surface-variant">{pkg.job.company ?? t("Empresa no indicada")} — {t("una línea por renglón, p. ej. calle y «CH-8005 Zürich»")}</span>
            <textarea aria-label={t("Dirección de la empresa")} rows={2} disabled={!draft} value={(letter.recipient ?? []).join("\n")}
              onChange={(e) => { const lines = e.target.value.split("\n").slice(0, 4); setLetter({ ...letter, recipient: lines.some((l) => l.trim()) ? lines : undefined }); }}
              placeholder={"Pfingstweidstrasse 60b\nCH-8005 Zürich"} className="rounded-md border border-outline-variant px-3 py-2 text-body-sm font-normal" />
          </label>
          <div className="mt-3 flex flex-col gap-3">
            <input aria-label={t("Asunto")} value={letter.subject} disabled={!draft} onChange={(e) => setLetter({ ...letter, subject: e.target.value })} className="rounded-md border border-outline-variant px-3 py-2 font-semibold" />
            <input aria-label={t("Saludo")} value={letter.salutation} disabled={!draft} onChange={(e) => setLetter({ ...letter, salutation: e.target.value })} className="rounded-md border border-outline-variant px-3 py-2" />
            {letter.paragraphs.map((paragraph, index) => (
              <div key={index} className="flex flex-col gap-1">
                <textarea aria-label={`${t("Párrafo")} ${index + 1}`} value={paragraph} disabled={!draft} rows={Math.max(3, paragraph.split("\n").length + 1)} onChange={(e) => setParagraph(index, e.target.value)} className="rounded-md border border-outline-variant px-3 py-2 text-body-sm leading-6" />
                {draft && letter.paragraphs.length > 1 && <button type="button" className="self-end text-xs text-on-surface-variant underline" onClick={() => setLetter({ ...letter, paragraphs: letter.paragraphs.filter((_, i) => i !== index) })}>{t("Quitar párrafo")}</button>}
              </div>
            ))}
            {draft && letter.paragraphs.length < 8 && <button type="button" className="self-start text-body-sm text-secondary underline" onClick={() => setLetter({ ...letter, paragraphs: [...letter.paragraphs, ""] })}>+ {t("Añadir párrafo")}</button>}
            <input aria-label={t("Despedida")} value={letter.closing} disabled={!draft} onChange={(e) => setLetter({ ...letter, closing: e.target.value })} className="rounded-md border border-outline-variant px-3 py-2" />
            <input aria-label={t("Firma")} value={letter.signature} disabled={!draft} onChange={(e) => setLetter({ ...letter, signature: e.target.value })} className="rounded-md border border-outline-variant px-3 py-2" />
            {draft && <Button variant="primary" disabled={!dirty || pending} onClick={() => run(() => updateLetter(pkg.id, { ...letter, paragraphs: letter.paragraphs.filter((p) => p.trim()), recipient: letter.recipient?.map((l) => l.trim()).filter(Boolean) }), t("Carta guardada."))}>{t("Guardar carta")}</Button>}
          </div>
        </Card>

        <Card>
          <p className="font-semibold text-on-surface">{t("Vista previa del CV")}</p>
          <article className="mt-3 overflow-hidden rounded-lg border border-outline-variant bg-white text-[13px] leading-5 text-slate-800">
            <div className="flex items-start justify-between gap-3 bg-[#155A76] p-4 text-white">
              <div className="min-w-0">
                <p className="text-xl font-bold">{pkg.cv.person.name}</p>
                <p className="text-xs font-bold uppercase text-[#E3F1F8]">{pkg.cv.person.title}</p>
                {pkg.cv.person.subtitle && <p className="text-xs text-[#CFE6F1]">{pkg.cv.person.subtitle}</p>}
                <p className="mt-1 break-words text-[11px] text-[#F2F8FB]">{pkg.cv.person.contact.join(" · ")}</p>
                {pkg.cv.person.availability && <p className="text-[11px] font-bold">{pkg.cv.person.availability}</p>}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- external user photo, rendered as-is */}
              {pkg.cv.person.photoUrl && <img src={pkg.cv.person.photoUrl} alt="" className="h-20 w-[74px] shrink-0 object-cover" />}
            </div>
            <div className="flex flex-col gap-1 p-4">
              <Bar>{pkg.cv.labels.profile}</Bar><p>{pkg.cv.person.summary}</p>
              {pkg.cv.competencies.length > 0 && <><Bar>{pkg.cv.labels.competencies}</Bar><ul className="list-disc pl-5">{pkg.cv.competencies.map((c) => <li key={c}>{c}</li>)}</ul></>}
              <Bar>{pkg.cv.labels.experience}</Bar>
              {pkg.cv.experience.map((e) => (
                <div key={e.sourceId} className="mb-2">
                  <p><b>{e.title}</b> <span className="text-xs text-slate-500">{e.period}</span></p>
                  <p className="text-xs font-bold text-[#155A76]">{[e.company, e.location].filter(Boolean).join(" · ")}</p>
                  <ul className="list-disc pl-5">{e.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
                </div>
              ))}
              {pkg.cv.knowledge.length > 0 && <><Bar>{pkg.cv.labels.knowledge}</Bar>{pkg.cv.knowledge.map((k) => <p key={k.area}><b className="text-[#0F4D67]">{k.area}:</b> {k.items.join(" · ")}</p>)}</>}
              {pkg.cv.certifications.length > 0 && <><Bar>{pkg.cv.labels.certifications}</Bar>{pkg.cv.certifications.map((c) => <p key={c.sourceId}><b>{c.title}</b> — {c.detail}</p>)}</>}
              {pkg.cv.education.length > 0 && <><Bar>{pkg.cv.labels.education}</Bar>{pkg.cv.education.map((e) => <p key={e.sourceId}><b>{e.title}</b> — {e.detail}</p>)}</>}
              {pkg.cv.languages.length > 0 && <><Bar>{pkg.cv.labels.languages}</Bar><p>{pkg.cv.languages.map((l) => `${l.name}: ${l.level}`).join(" · ")}</p></>}
            </div>
          </article>
        </Card>
      </section>

      <Card>
        {draft ? (
          <div className="flex flex-col gap-3">
            {applied ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" disabled aria-disabled="true">{t("Oferta aplicada")}</Button>
                  <p className="text-body-sm text-on-surface-variant">{pkg.application?.date ? `${t("Enviada el")} ${new Intl.DateTimeFormat(uiLocale, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${pkg.application.date}T12:00:00`))}` : t("Ya consta como enviada en tus candidaturas.")}</p>
                </div>
                {pkg.application?.status === "applied" && <ReopenControl pending={pending} t={t} onConfirm={reopen} />}
              </div>
            ) : (
              identityIssues.length || pkg.gaps.includes(STALE_DOCUMENTS) ? <p role="alert" className="text-amber-800">{t("Corrige la oferta y regenera los documentos antes de enviar.")}</p> : <SendPanel packageId={pkg.id} jobUrl={pkg.job.url} options={sendOptions} letterDirty={dirty} />
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-body-sm text-on-surface-variant">{t(STATUS[pkg.status])}</p>
            {pkg.status === "sent"
              ? (!pkg.application || pkg.application.status === "applied") && <ReopenControl pending={pending} t={t} onConfirm={reopen} />
              : <div><Button variant="secondary" disabled={pending} onClick={reopen}>{t("Volver a borrador")}</Button></div>}
          </div>
        )}
        {message && <p className="mt-2 text-body-sm text-emerald-700">{message}</p>}
        {error && <p role="alert" className="mt-2 text-body-sm text-error">{t(error)}</p>}
      </Card>
    </div>
  );
}

/** "I have not sent it": two steps, so a stray tap never changes the record. */
function ReopenControl({ pending, t, onConfirm }: { pending: boolean; t: (key: string) => string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <div><Button variant="secondary" disabled={pending} onClick={() => setAsking(true)}>{t("No la he enviado: volver a borrador")}</Button></div>;
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
      <p className="text-body-sm font-medium text-amber-900">{t("¿Confirmas que no la has enviado? Se quitará «Aplicado», la fecha y el recordatorio de seguimiento, y podrás editar y enviar la candidatura.")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={pending} onClick={() => { setAsking(false); onConfirm(); }}>{t("Sí, volver a borrador")}</Button>
        <Button variant="secondary" disabled={pending} onClick={() => setAsking(false)}>{t("Cancelar")}</Button>
      </div>
    </div>
  );
}

function Bar({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 bg-[#0F4D67] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">{children}</p>;
}
