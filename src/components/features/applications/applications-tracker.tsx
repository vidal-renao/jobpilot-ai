"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils/cn";
import { ApplicationDetails } from "./application-details";
import { setApplicationStatus } from "@/app/(dashboard)/jobs/actions";
import { deleteApplications } from "@/app/(dashboard)/applications/actions";

type Item = {
  notes: { id: string; body: string }[];
  id: string;
  jobId: string;
  position: string;
  company: string;
  location: string;
  status: string;
  applicationDate: string | null;
  followUpDate: string | null;
  directJobUrl: string;
};

const LABELS: Record<string, string> = {
  not_applied: "Sin aplicar",
  preparing: "Preparando",
  applied: "Enviada",
  interview: "Entrevista",
  rejected: "Rechazado",
  offer: "Oferta",
};

/** Pipeline order of the sections; any other status found is appended after these. */
const ORDER = ["preparing", "applied", "interview", "offer", "rejected"];
/** Status colours: always shown together with the label text (colour is never the only signal). */
const TONE: Record<string, { dot: string; badge: string; rail: string }> = {
  preparing: { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-800 ring-amber-200", rail: "border-l-amber-400" },
  applied: { dot: "bg-blue-600", badge: "bg-blue-50 text-blue-800 ring-blue-200", rail: "border-l-blue-500" },
  interview: { dot: "bg-violet-600", badge: "bg-violet-50 text-violet-800 ring-violet-200", rail: "border-l-violet-500" },
  offer: { dot: "bg-emerald-600", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", rail: "border-l-emerald-500" },
  rejected: { dot: "bg-slate-400", badge: "bg-slate-100 text-slate-700 ring-slate-200", rail: "border-l-slate-300" },
};
const toneOf = (status: string) => TONE[status] ?? TONE.rejected;
const SENT = new Set(["applied", "interview", "offer", "rejected"]);
const STORAGE_KEY = "jobpilot.applications.open";

export function ApplicationsTracker({ items, focusJobId }: { items: Item[]; focusJobId?: string }) {
  const t = useI18n();
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const focus = items.find(item => item.jobId === focusJobId);
  const [open, setOpen] = useState<Set<string>>(new Set(focus ? [focus.status] : ["applied"]));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);

  // Remember which sections the viewer left open (per browser; harmless when storage is unavailable).
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a per-browser preference after hydration
      if (Array.isArray(saved) && saved.length) setOpen(new Set([...saved.filter((value): value is string => typeof value === "string"), ...(focus ? [focus.status] : [])]));
    } catch { /* storage blocked: start collapsed */ }
  }, [focus]);
  useEffect(() => {
    if (focusJobId) document.getElementById("application-" + focusJobId)?.scrollIntoView?.({block:"center"});
  }, [focusJobId, open]);
  const persist = (next: Set<string>) => {
    setOpen(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next])); } catch { /* ignore */ }
  };

  const groups = useMemo(() => {
    const statuses = [...ORDER, ...[...new Set(items.map((item) => item.status))].filter((status) => !ORDER.includes(status))];
    return statuses.map((status) => ({ status, items: items.filter((item) => item.status === status) })).filter((group) => group.items.length);
  }, [items]);
  const ids = useMemo(() => new Set(items.map((item) => item.id)), [items]);
  const selection = [...selected].filter((id) => ids.has(id));
  const sentSelected = items.filter((item) => selected.has(item.id) && SENT.has(item.status)).length;

  const active = items.filter((item) => !["rejected", "offer"].includes(item.status)).length;
  const interviews = items.filter((item) => item.status === "interview").length;
  const offers = items.filter((item) => item.status === "offer").length;

  const toggleSection = (status: string) => {
    const next = new Set(open);
    if (next.has(status)) next.delete(status); else next.add(status);
    persist(next);
  };
  const allOpen = groups.length > 0 && groups.every((group) => open.has(group.status));
  const setMany = (values: string[], on: boolean) => setSelected((current) => {
    const next = new Set(current);
    for (const id of values) { if (on) next.add(id); else next.delete(id); }
    return next;
  });
  const clearSelection = () => { setSelected(new Set()); setConfirm(false); };

  const changeStatus = (item: Item, status: string) => startTransition(async () => {
    try { setError(""); setNotice(""); await setApplicationStatus(item.jobId, status); }
    catch { setError("No se pudo cambiar el estado. Inténtalo de nuevo."); }
  });
  const remove = (values: string[]) => startTransition(async () => {
    setError(""); setNotice(""); setConfirm(false);
    const result = await deleteApplications(values);
    if (!result.success) { setError(result.error); return; }
    const { deleted } = result.data;
    setNotice(`${deleted} ${t(deleted === 1 ? "candidatura eliminada" : "candidaturas eliminadas")}`);
    setMany(values, false);
    router.refresh();
  });

  return (
    <div className={cn("flex flex-col gap-6", selection.length > 0 && "pb-28")}>
      <section className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">{t("Application Pipeline")}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{t("Candidaturas bajo control")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{t("Consulta dónde está cada candidatura, revisa las respuestas y decide el siguiente paso.")}</p>
        <div className="mt-6 grid grid-cols-3 gap-3 sm:max-w-xl">
          <Metric value={active} label={t("Activas")} />
          <Metric value={interviews} label={t("Entrevistas")} />
          <Metric value={offers} label={t("Ofertas")} />
        </div>
      </section>

      {error && <p role="alert" className="text-error">{t(error)}</p>}
      {notice && <p role="status" className="text-sm font-medium text-emerald-700">{notice}</p>}

      {groups.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">{items.length} {t(items.length === 1 ? "candidatura" : "candidaturas")} · {groups.length} {t(groups.length === 1 ? "estado" : "estados")}</p>
          <button type="button" onClick={() => persist(allOpen ? new Set() : new Set(groups.map((group) => group.status)))}
            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            {t(allOpen ? "Cerrar todo" : "Abrir todo")}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {groups.map((group) => {
          const label = t(LABELS[group.status] ?? group.status);
          const tone = toneOf(group.status);
          const expanded = open.has(group.status);
          const groupIds = group.items.map((item) => item.id);
          const groupSelected = groupIds.filter((id) => selected.has(id)).length;
          const panelId = `applications-${group.status}`;
          return (
            <section key={group.status} aria-label={label} className={cn("overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm", "border-l-4", tone.rail)}>
              <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <input type="checkbox" aria-label={`${t("Seleccionar todas en")} ${label}`}
                  checked={groupSelected === groupIds.length}
                  ref={(el) => { if (el) el.indeterminate = groupSelected > 0 && groupSelected < groupIds.length; }}
                  onChange={(e) => setMany(groupIds, e.target.checked)}
                  className="h-5 w-5 shrink-0 cursor-pointer rounded accent-blue-600" />
                <button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => toggleSection(group.status)}
                  className="flex min-h-11 flex-1 items-center gap-3 text-left">
                  <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-full", tone.dot)} />
                  <span className="text-base font-semibold text-slate-950">{label}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{group.items.length}</span>
                  <span className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-700 transition hover:bg-slate-50">
                    <Glyph name={expanded ? "minus" : "plus"} className="h-5 w-5" />
                    <span className="sr-only">{t(expanded ? "Ocultar" : "Mostrar")}</span>
                  </span>
                </button>
              </div>
              {expanded && (
                <div id={panelId} className="grid gap-3 border-t border-slate-100 bg-slate-50/60 p-3 sm:p-4 xl:grid-cols-2">
                  {group.items.map((item) => (
                    <ApplicationCard key={item.id} item={item} t={t} pending={pending} selected={selected.has(item.id)}
                      onSelect={(on) => setMany([item.id], on)} onStatus={(status) => changeStatus(item, status)} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {!items.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{t("Aún no hay candidaturas. Desde Jobs cambia una oferta a “Preparando” o “Aplicado” y aparecerá aquí.")}</div>}

      {selection.length > 0 && (
        <div role="region" aria-label={t("Selección")} className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-950 px-4 py-3 text-sm text-white shadow-2xl lg:bottom-6">
          <span className="font-semibold">{selection.length} {t(selection.length === 1 ? "candidatura seleccionada" : "candidaturas seleccionadas")}</span>
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>{sentSelected ? `${sentSelected} ${t(sentSelected === 1 ? "ya enviada perderá su fecha y estado." : "ya enviadas perderán su fecha y estado.")} ` : ""}{t("Se borran también sus notas. No se puede deshacer.")}</span>
              <button type="button" disabled={pending} onClick={() => remove(selection)} className="rounded-lg bg-red-600 px-3 py-2 font-semibold hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50">{pending ? t("Eliminando…") : `${t("Sí, eliminar")} ${selection.length}`}</button>
              <button type="button" disabled={pending} onClick={() => setConfirm(false)} className="rounded-lg px-3 py-2 font-medium hover:bg-white/10">{t("Cancelar")}</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setConfirm(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 font-semibold hover:bg-red-500"><Glyph name="trash" className="h-4 w-4" />{t("Eliminar seleccionadas")}</button>
              <button type="button" onClick={clearSelection} className="rounded-lg px-3 py-2 font-medium hover:bg-white/10">{t("Quitar selección")}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ApplicationCard({ item, t, pending, selected, onSelect, onStatus }: {
  item: Item; t: (key: string) => string; pending: boolean; selected: boolean;
  onSelect: (on: boolean) => void; onStatus: (status: string) => void;
}) {
  const tone = toneOf(item.status);
  return (
    <article id={"application-" + item.jobId} className={cn("scroll-mt-24","rounded-xl border bg-white p-4 shadow-sm transition", selected ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200")}>
      <div className="flex items-start gap-3">
        <input type="checkbox" aria-label={`${t("Seleccionar")} ${item.position}`} checked={selected} onChange={(e) => onSelect(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded accent-blue-600" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="truncate text-sm font-semibold text-blue-700">{item.company}</p>
            <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1", tone.badge)}>
              <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />{t(LABELS[item.status] ?? item.status)}
            </span>
          </div>
          <h3 className="mt-1 text-base font-semibold leading-snug text-slate-950">{item.position}</h3>
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <div className="inline-flex items-center gap-1"><Glyph name="pin" className="h-3.5 w-3.5" /><dt className="sr-only">{t("Lugar de trabajo")}</dt><dd>{item.location || t("Ubicación no indicada")}</dd></div>
            <div className="inline-flex items-center gap-1"><Glyph name="calendar" className="h-3.5 w-3.5" /><dt>{t("Enviada:")}</dt><dd className="font-medium text-slate-700">{item.applicationDate ?? "—"}</dd></div>
            <div className="inline-flex items-center gap-1"><Glyph name="clock" className="h-3.5 w-3.5" /><dt>{t("Seguimiento:")}</dt><dd className="font-medium text-slate-700">{item.followUpDate ?? "—"}</dd></div>
          </dl>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <select aria-label={`${t("Estado de")} ${item.position}`} disabled={pending} value={item.status} onChange={(e) => onStatus(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
          {Object.entries(LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
        {item.directJobUrl && <a href={item.directJobUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">{t("Abrir oferta")}<Glyph name="external" className="h-4 w-4" /></a>}
      </div>
      <ApplicationDetails item={item} />
    </article>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3"><div className="text-2xl font-bold">{value}</div><div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}

/** Small inline icons: no icon-font dependency, inherit the text colour, always decorative. */
const PATHS: Record<"plus" | "minus" | "trash" | "pin" | "calendar" | "clock" | "external", string> = {
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  pin: "M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  calendar: "M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
};
function Glyph({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={cn("shrink-0", className)}>
      <path d={PATHS[name]} />
    </svg>
  );
}
