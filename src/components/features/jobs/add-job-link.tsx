"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { previewLink, previewText, saveLinkedJob } from "@/app/(dashboard)/jobs/import-actions";
import type { JobDraft, OwnJobMatch } from "@/lib/domain/jobs/link-import";

const today = () => new Date().toISOString().slice(0, 10);
const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none";

/**
 * Paste a link from any portal (or add an application made elsewhere) → editable preview →
 * prepare CV + letter, or record it as already sent. Nothing is ever sent from here.
 */
export function AddJobLink({ initialUrl = "", initialText = "", autoRead = false, compact = false }: { initialUrl?: string; initialText?: string; autoRead?: boolean; compact?: boolean }) {
  const t = useI18n();
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [source, setSource] = useState<"link" | "text">(initialText ? "text" : "link");
  const [text, setText] = useState(initialText);
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [mode, setMode] = useState<"prepare" | "record">("prepare");
  const [status, setStatus] = useState("applied");
  const [date, setDate] = useState(today());
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const read = (from: "link" | "text" = source) => start(async () => {
    setMessage(null);
    const result = from === "text" ? await previewText(text) : await previewLink(url);
    if (!result.success) { setMessage({ tone: "error", text: result.error }); return; }
    setDraft(result.data);
    if (result.data.existingJobId && result.data.matches?.length) setMessage({ tone: "ok", text: "Coincide con una oferta que ya tienes: se completará con este texto en lugar de duplicarla. Revisa los datos." });
    else if (result.data.existingJobId) setMessage({ tone: "ok", text: "Esta oferta ya está en JobPilot: se usará la existente." });
    else if (from === "text") setMessage({ tone: "ok", text: "Datos rellenados a partir del texto. Revísalos antes de guardar." });
    else if (result.data.quality === "none") setMessage({ tone: "error", text: "Este portal no deja leer la oferta. Pega el texto de la oferta o completa los datos a mano." });
  });
  // Pasted into the job search (link or copied page text): read it straight away.
  const started = useRef(false);
  useEffect(() => { if (autoRead && (initialUrl || initialText) && !started.current) { started.current = true; read(initialText ? "text" : "link"); } }, [autoRead, initialUrl, initialText]); // eslint-disable-line react-hooks/exhaustive-deps

  const manual = () => { setMessage(null); setDraft({ url: null, title: "", company: "", location: "", companyAddress: null, workload: null, datePosted: null, summary: null, skills: [], contact: null, quality: "none" }); setMode("record"); };

  const save = () => start(async () => {
    if (!draft) return;
    setMessage(null);
    const result = await saveLinkedJob(draft, mode === "prepare" ? { kind: "prepare" } : { kind: "record", status, applicationDate: date || null });
    if (!result.success) { setMessage({ tone: "error", text: result.error }); return; }
    if (result.data.packageId) { router.push(`/applications/package/${result.data.packageId}`); return; }
    setDraft(null); setUrl(""); setText(""); setMode("prepare");
    setMessage({ tone: "ok", text: "Candidatura registrada." });
    router.refresh();
  });

  // The posting belongs to one of the user's own jobs (e.g. its alert): fill the empty fields from it.
  const pick = (match: OwnJobMatch | null) => setDraft((current) => current && (match
    ? { ...current, existingJobId: match.id, title: match.title, url: current.url ?? match.url, location: current.location || match.location, workload: current.workload ?? match.workload }
    : { ...current, existingJobId: null }));
  // Fields the text did not state stay visibly empty: the user completes them, nothing is invented.
  const missing = (value: string | null | undefined) => (value ?? "").trim() ? "" : "border-amber-300 bg-amber-50/60";
  const missingHint = <span className="ml-1 font-normal text-amber-700">· {t("no aparece en el texto")}</span>;

  const set = (key: keyof JobDraft) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((current) => current && ({ ...current, [key]: key === "skills" ? event.target.value.split(",").map((s) => s.trim()).filter(Boolean) : (event.target.value || (key === "title" || key === "company" || key === "location" ? "" : null)) }));

  // Contact person: prefilled when the posting names one (first name + surname); typing marks it as entered by the user.
  const setContact = (patch: { name?: string; gender?: "f" | "m" | "x" }) =>
    setDraft((current) => {
      if (!current) return current;
      const name = patch.name ?? current.contact?.name ?? "";
      if (!name.trim()) return { ...current, contact: null };
      const saved = current.contact;
      // Role and phone describe the detected person: kept while the name stays; the position contact always stays.
      const same = saved && saved.name === name ? { role: saved.role, phone: saved.phone } : {};
      return { ...current, contact: { ...same, ...(saved?.jobContact ? { jobContact: saved.jobContact } : {}), name, gender: patch.gender ?? saved?.gender ?? "x", source: "user" } };
    });

  return (
    <section aria-labelledby="add-job-title" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 id="add-job-title" className="text-base font-semibold text-slate-950">{t("Añadir oferta de cualquier portal")}</h2>
      {!compact && <p className="mt-1 text-sm text-slate-500">{t("Pega el enlace (jobs.ch, LinkedIn, Indeed, web de la empresa…). JobPilot la lee, la puntúa con tu perfil y prepara CV y carta.")}</p>}
      {!compact && (
        <div role="tablist" aria-label={t("Cómo añadir la oferta")} className="mt-3 inline-flex rounded-xl bg-slate-100 p-1 text-sm">
          {(["link", "text"] as const).map((value) => (
            <button key={value} type="button" role="tab" aria-selected={source === value} onClick={() => setSource(value)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${source === value ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
              {value === "link" ? t("Enlace") : t("Texto de la oferta")}
            </button>
          ))}
        </div>
      )}
      {source === "link" ? (
        <form className={`mt-3 flex-col gap-2 sm:flex-row ${compact ? "hidden" : "flex"}`} onSubmit={(event) => { event.preventDefault(); read("link"); }}>
          <label className="sr-only" htmlFor="job-link">{t("Enlace de la oferta")}</label>
          <input id="job-link" type="url" inputMode="url" required placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} className={field} />
          <button type="submit" disabled={pending || !url} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{pending && !draft ? t("Leyendo…") : t("Leer oferta")}</button>
        </form>
      ) : (
        <form className={`mt-3 flex-col gap-2 ${compact ? "hidden" : "flex"}`} onSubmit={(event) => { event.preventDefault(); read("text"); }}>
          <label className="text-xs text-slate-500" htmlFor="job-text">{t("Copia toda la página de la oferta (Indeed, LinkedIn…) y pégala aquí: JobPilot rellena puesto, empresa, ubicación, pensum, descripción y enlace.")}</label>
          <textarea id="job-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Pega aquí el texto de la oferta…")} className={field} />
          <button type="submit" disabled={pending || text.trim().length < 30} className="self-start rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{pending && !draft ? t("Leyendo…") : t("Rellenar datos")}</button>
        </form>
      )}
      {compact && pending && !draft && <p role="status" className="mt-2 text-sm text-slate-500">{t("Leyendo…")}</p>}
      {!compact && <button type="button" onClick={manual} className="mt-2 text-xs font-medium text-blue-700 underline-offset-2 hover:underline">{t("¿Sin enlace? Registrar una candidatura hecha fuera de JobPilot")}</button>}

      {message && <p role={message.tone === "error" ? "alert" : "status"} className={`mt-3 text-sm ${message.tone === "error" ? "text-amber-700" : "text-emerald-700"}`}>{t(message.text)}</p>}

      {draft && (
        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {draft.matches && draft.matches.length > 0 && (
            <fieldset className="flex flex-col gap-1.5 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:col-span-2">
              <legend className="px-1 text-xs font-semibold text-blue-900">{t("¿Es una de tus ofertas de esta empresa?")}</legend>
              {draft.matches.map((match) => (
                <label key={match.id} className="flex items-start gap-2 text-sm text-slate-800">
                  <input type="radio" name="own-job" className="mt-1" checked={draft.existingJobId === match.id} onChange={() => pick(match)} />
                  <span><span className="font-semibold">{match.title}</span><span className="text-slate-500"> · {[match.company, match.location, match.source].filter(Boolean).join(" · ")}</span></span>
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="radio" name="own-job" checked={!draft.existingJobId} onChange={() => pick(null)} />{t("Ninguna: guardarla como oferta nueva")}
              </label>
            </fieldset>
          )}
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">{t("Puesto")} *{!draft.title.trim() && missingHint}<input required value={draft.title} onChange={set("title")} className={`mt-1 ${field} ${missing(draft.title)}`} /></label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">{t("Enlace de la oferta")}{!draft.url && missingHint}<input type="url" value={draft.url ?? ""} onChange={set("url")} placeholder="https://…" className={`mt-1 ${field} ${missing(draft.url)}`} /></label>
          <label className="text-xs font-medium text-slate-600">{t("Empresa")}{!draft.company.trim() && missingHint}<input value={draft.company} onChange={set("company")} className={`mt-1 ${field} ${missing(draft.company)}`} /></label>
          <label className="text-xs font-medium text-slate-600">{t("Lugar de trabajo")}{!draft.location.trim() && missingHint}<input value={draft.location} onChange={set("location")} className={`mt-1 ${field} ${missing(draft.location)}`} /></label>
          <label className="text-xs font-medium text-slate-600">{t("Dirección de la empresa")}<input value={draft.companyAddress ?? ""} onChange={set("companyAddress")} placeholder={t("Calle 1, 8000 Ciudad")} className={`mt-1 ${field}`} /></label>
          <label className="text-xs font-medium text-slate-600">{t("Carga de trabajo")}{!draft.workload && missingHint}<input value={draft.workload ?? ""} onChange={set("workload")} placeholder="80-100%" className={`mt-1 ${field} ${missing(draft.workload)}`} /></label>
          <label className="text-xs font-medium text-slate-600">{t("Competencias (separadas por comas)")}<input value={draft.skills.join(", ")} onChange={set("skills")} className={`mt-1 ${field}`} /></label>
          <div className="grid gap-2 sm:col-span-2 sm:grid-cols-[1fr_auto]">
            <label className="text-xs font-medium text-slate-600">
              {t("Persona de contacto")}{draft.contact?.source === "ad" ? ` · ${t("detectada en el anuncio")}` : ""}
              <input value={draft.contact?.name ?? ""} onChange={(e) => setContact({ name: e.target.value })} placeholder={t("Nombre y apellido")} className={`mt-1 ${field}`} />
            </label>
            <label className="text-xs font-medium text-slate-600">{t("Tratamiento")}
              <select value={draft.contact?.gender ?? "x"} disabled={!draft.contact} onChange={(e) => setContact({ gender: e.target.value as "f" | "m" | "x" })} className={`mt-1 ${field}`}>
                <option value="f">{t("Sra. / Frau / Ms")}</option><option value="m">{t("Sr. / Herr / Mr")}</option><option value="x">{t("Sin tratamiento")}</option>
              </select>
            </label>
            {draft.contact && (draft.contact.role || draft.contact.phone || draft.contact.jobContact) && (
              <div className="text-xs text-slate-500 sm:col-span-2">
                {(draft.contact.role || draft.contact.phone) && <p>{[draft.contact.role, draft.contact.phone].filter(Boolean).join(" · ")}</p>}
                {draft.contact.jobContact && <p>{t("Preguntas sobre el puesto")}: {[draft.contact.jobContact.name, draft.contact.jobContact.role, draft.contact.jobContact.phone].filter(Boolean).join(" · ")}</p>}
              </div>
            )}
          </div>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">{t("Resumen")}<textarea rows={3} value={draft.summary ?? ""} onChange={set("summary")} className={`mt-1 ${field}`} /></label>

          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="text-xs font-medium text-slate-600">{t("¿Qué quieres hacer?")}</legend>
            <label className="flex items-center gap-2 text-sm text-slate-800"><input type="radio" name="mode" checked={mode === "prepare"} onChange={() => setMode("prepare")} />{t("Preparar candidatura (CV y carta en el idioma de la oferta)")}</label>
            <label className="flex items-center gap-2 text-sm text-slate-800"><input type="radio" name="mode" checked={mode === "record"} onChange={() => setMode("record")} />{t("Ya la envié: solo registrarla")}</label>
            {mode === "record" && (
              <div className="flex flex-wrap gap-2 pl-6">
                <select aria-label={t("Estado")} value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <option value="applied">{t("Aplicado")}</option><option value="interview">{t("Entrevista")}</option><option value="rejected">{t("Rechazado")}</option><option value="offer">{t("Oferta")}</option>
                </select>
                <input aria-label={t("Fecha de envío")} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
            )}
          </fieldset>

          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="button" onClick={save} disabled={pending || draft.title.trim().length < 2} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
              {pending ? t("Guardando…") : mode === "prepare" ? t("Guardar y preparar candidatura") : t("Registrar candidatura")}
            </button>
            <button type="button" onClick={() => { setDraft(null); setMessage(null); }} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{t("Cancelar")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
