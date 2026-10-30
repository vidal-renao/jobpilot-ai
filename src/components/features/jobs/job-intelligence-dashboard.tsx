"use client";
import { useI18n, useLocale } from "@/lib/i18n/provider";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { deleteJobs, enrichJob, restoreJobs, setApplicationStatus, toggleFavorite } from "@/app/(dashboard)/jobs/actions";
import { prepareApplication } from "@/app/(dashboard)/applications/package-actions";
import { NEEDS_POSTING } from "@/lib/domain/applications/needs-posting";
import { ORIGIN_PLACES, distanceKm } from "@/lib/catalogue/places";
import { AddJobLink } from "./add-job-link";
import { JobCard, STATUS_LABELS, type RadarJob } from "./job-card";
import { MatchLegend } from "./match-flag";
import { RadarHero } from "./radar-hero";
import { dayKey, groupByDay } from "./job-days";
import type { SourceKind } from "@/lib/domain/jobs/freshness";

const PAGE_SIZE = 40;
const KINDS: SourceKind[] = ["email", "own", "catalogue"];
const KIND_LABELS: Record<SourceKind, string> = { email: "Alertas por email", own: "Añadidas por ti", catalogue: "Catálogo" };
const VIEW_KEY = "jobpilot.jobs.view";
const VIEW_EVENT = "jobpilot:jobs-view";
// Without browser storage (private mode) the choice lives in memory until reload.
const memory = { view: "list" as "list" | "cards" };
const readView = (): "list" | "cards" => {
  try { const saved = localStorage.getItem(VIEW_KEY); return saved === "cards" || saved === "list" ? saved : memory.view; } catch { return memory.view; }
};
const saveView = (next: "list" | "cards") => {
  memory.view = next;
  try { localStorage.setItem(VIEW_KEY, next); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(VIEW_EVENT));
};
const subscribeView = (notify: () => void) => {
  window.addEventListener(VIEW_EVENT, notify); window.addEventListener("storage", notify);
  return () => { window.removeEventListener(VIEW_EVENT, notify); window.removeEventListener("storage", notify); };
};
const ACTIVE_STATUSES = ["preparing", "applied", "interview"];

type Source = { slug: string; name: string; ingestion_mode: string; status: string; last_ingested_at: string | null };
type LastRun = { started_at: string; completed_at: string | null; jobs_discovered: number; jobs_validated: number; jobs_active: number };

type Props = {
  homePlace: string | null;
  matchingReady: boolean;
  ingestionStatus: string | null; profileName: string; timezone: string; jobSort: "recent" | "skills"; now: number; initialQuery?: string; jobs: RadarJob[]; sources: Source[]; lastRun: LastRun | null };

function dateTime(value: string | null, timezone: string, locale: string) {
  if (!value) return "Nunca";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}

/** Ordering by fit: verified percentage first, then «Por verificar», then not compatible. */
const rank = (job: RadarJob) => job.score ?? (job.matchState === "unverified" ? -0.5 : -1);
const sortTime = (job: RadarJob) => (job.datePosted ? new Date(`${job.datePosted}T12:00:00`).getTime() : new Date(job.firstSeenAt).getTime());

export function JobIntelligenceDashboard({ homePlace, matchingReady, jobs: allJobs, sources, lastRun, ingestionStatus, profileName, timezone, jobSort, now, initialQuery = "" }: Props) {
  const t = useI18n();
  const locale = useLocale();
  const router = useRouter();
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 300000); return () => clearInterval(timer); }, [router]);
  const catalogueSources = sources.filter(source => ["greenhouse", "smartrecruiters"].includes(source.slug));
  const live = ingestionStatus === "success" && catalogueSources.length === 2 && catalogueSources.every(source => source.last_ingested_at && now - new Date(source.last_ingested_at).getTime() < 48 * 60 * 60 * 1000);
  const resultsRef = useRef<HTMLDivElement>(null);
  // Jobs the user removed from the radar (shared catalogue or already sent) live in a separate «Ocultas» view.
  const [showHidden, setShowHidden] = useState(false);
  const hiddenCount = useMemo(() => allJobs.filter((job) => job.hidden).length, [allJobs]);
  const viewHidden = showHidden && hiddenCount > 0;
  const jobs = useMemo(() => allJobs.filter((job) => (viewHidden ? job.hidden : !job.hidden)), [allJobs, viewHidden]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState(initialQuery);
  // A whole job page pasted into the search (several lines) is imported instead of searched.
  const [pastedText, setPastedText] = useState("");
  const onSearchPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").trim();
    if (pasted.includes("\n") && pasted.length > 60 && !/^https?:\/\/\S+$/i.test(pasted)) { event.preventDefault(); setPastedText(pasted); setQuery(""); }
  };
  const [source, setSource] = useState("all");
  const [area, setArea] = useState("all");
  const [freshness, setFreshness] = useState("all");
  const [workflow, setWorkflow] = useState("all");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const defaultScore = matchingReady ? "match" : "all";
  const [minScore, setMinScore] = useState(defaultScore);
  const [roleArea, setRoleArea] = useState("all");
  const [origin, setOrigin] = useState(homePlace ?? "Basel");
  const [radius, setRadius] = useState("all");
  const [workMode, setWorkMode] = useState("all");
  const [pensum, setPensum] = useState("all");
  const [sort, setSort] = useState<"recent" | "skills" | "distance">(jobSort);
  const [groupDays, setGroupDays] = useState(true);
  // Origin of the offers: e-mail alerts, added by the user (link / pasted text) or the shared catalogue.
  const [kind, setKind] = useState<"all" | SourceKind>("all");
  // List (compact rows) or cards; remembered per browser as a convenience only.
  const view = useSyncExternalStore(subscribeView, readView, () => "list" as const);
  const chooseView = saveView;
  // Day sections: the newest one starts open; the user opens or closes any of them.
  const [toggledDays, setToggledDays] = useState<Set<string>>(new Set());
  const filtersKey = [query, source, area, freshness, workflow, favoriteOnly, minScore, roleArea, origin, radius, workMode, pensum, sort, kind].join("|");
  const [page, setPage] = useState({ key: "", count: PAGE_SIZE });
  const visible = page.key === filtersKey ? page.count : PAGE_SIZE;
  const [showFilters, setShowFilters] = useState(false);
  const activeFilters = [source !== "all", area !== "all", freshness !== "all", workflow !== "all", favoriteOnly, minScore !== defaultScore, roleArea !== "all", radius !== "all", workMode !== "all", pensum !== "all"].filter(Boolean).length;
  const resetFilters = () => { setQuery(""); setSource("all"); setArea("all"); setFreshness("all"); setWorkflow("all"); setFavoriteOnly(false); setMinScore(defaultScore); setRoleArea("all"); setRadius("all"); setWorkMode("all"); setPensum("all"); setSort(jobSort); setGroupDays(true); setKind("all"); };
  const originPlace = ORIGIN_PLACES.find((place) => place.name === origin) ?? null;
  const distanceOf = (job: RadarJob) => (originPlace && job.coords ? distanceKm(originPlace, job.coords) : null);
  const [pending, startTransition] = useTransition();
  const [preparing, setPreparing] = useState<string | null>(null);
  // Own alert without the posting text: the card asks for the ad, then prepares the application.
  const [askPosting, setAskPosting] = useState<string | null>(null);
  const today = dayKey(now, timezone);

  // ── Selection (only the user's own, not-yet-sent jobs can be deleted) ──
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const removableIds = useMemo(() => new Set(jobs.filter((job) => job.removable).map((job) => job.id)), [jobs]);
  const selection = [...selected].filter((id) => removableIds.has(id));
  const selectionDeletes = jobs.filter((job) => selected.has(job.id) && job.deletable).length;
  const setMany = (ids: string[], value: boolean) => setSelected((current) => {
    const next = new Set(current);
    for (const id of ids) { if (value) next.add(id); else next.delete(id); }
    return next;
  });
  const clearSelection = () => { setSelected(new Set()); setConfirmBulk(false); };

  const remove = (ids: string[]) => startTransition(async () => {
    setError(""); setNotice(""); setConfirmBulk(false);
    const result = await deleteJobs(ids);
    if (!result.success) { setError(result.error); return; }
    const { deleted, hidden, failed } = result.data;
    const parts: string[] = [];
    if (deleted) parts.push(`${deleted} ${t(deleted === 1 ? "oferta eliminada" : "ofertas eliminadas")}`);
    if (hidden) parts.push(`${hidden} ${t(hidden === 1 ? "oculta de tu radar" : "ocultas de tu radar")}`);
    if (failed) parts.push(`${failed} ${t("no se pudieron eliminar")}`);
    setNotice(parts.join(" · "));
    setMany(ids, false);
    router.refresh();
  });
  const restore = (ids: string[]) => startTransition(async () => {
    setError(""); setNotice("");
    const result = await restoreJobs(ids);
    if (!result.success) { setError(result.error); return; }
    const { restored } = result.data;
    setNotice(`${restored} ${t(restored === 1 ? "oferta restaurada" : "ofertas restauradas")}`);
    setMany(ids, false);
    if (restored >= hiddenCount) setShowHidden(false);
    router.refresh();
  });
  const prepare = (job: RadarJob) => startTransition(async () => {
    setError(""); setPreparing(job.id);
    const result = await prepareApplication(job.id);
    setPreparing(null);
    if (!result.success) {
      if (result.error === NEEDS_POSTING && job.owned) { setAskPosting(job.id); return; }
      setError(result.error); return;
    }
    setAskPosting(null);
    router.push(`/applications/package/${result.data}`);
  });
  // Returns an error message for the card, or null when the job was updated.
  const verify = async (job: RadarJob, text: string) => {
    const result = await enrichJob(job.id, text);
    if (!result.success) return result.error;
    // The user was preparing this application: continue with the documents now that the ad is known.
    if (askPosting === job.id) { prepare(job); return null; }
    const found = result.data.skills.length;
    setNotice(result.data.verified
      ? `${job.position}: ${found} ${t("habilidades detectadas · encaje recalculado")}`
      : `${job.position}: ${found} ${t("habilidades detectadas, insuficientes para un porcentaje. Sigue «Por verificar».")}`);
    router.refresh();
    return null;
  };
  const run = (action: () => Promise<void>) => startTransition(async () => { setError(""); try { await action(); } catch { setError(t("No se pudo guardar el cambio. Inténtalo de nuevo.")); } });

  const areas = useMemo(() => Array.from(new Set(jobs.map((job) => job.location))).sort(), [jobs]);
  const sourceNames = useMemo(() => Array.from(new Set(jobs.map((j) => j.sourceName))).sort(), [jobs]);
  const roleAreas = useMemo(() => Array.from(new Set(jobs.map((j) => j.area).filter((a): a is string => Boolean(a)))).sort(), [jobs]);

  const filteredBase = useMemo(() => {
    return jobs
      .filter((job) => {
        const haystack = `${job.position} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
        if (query && !/^https?:\/\//i.test(query.trim()) && !haystack.includes(query.toLowerCase())) return false;
        if (source !== "all" && job.sourceName !== source) return false;
        if (area !== "all" && job.location !== area) return false;
        if (workflow === "active" && !ACTIVE_STATUSES.includes(job.applicationStatus)) return false;
        if (workflow !== "all" && workflow !== "active" && job.applicationStatus !== workflow) return false;
        if (favoriteOnly && !job.isFavorite) return false;
        // "Solo compatibles" is the default view; favourites and pipeline filters are explicit choices
        // and must show the user's own jobs even when they do not match the active profile.
        if (minScore === "match" && job.matchState === null && !favoriteOnly && workflow === "all") return false;
        if (minScore === "unverified" && job.matchState !== "unverified") return false;
        if (!["match", "all", "unverified"].includes(minScore) && (job.score ?? -1) < Number(minScore)) return false;
        if (roleArea !== "all" && job.area !== roleArea) return false;
        if (workMode !== "all" && job.workMode !== workMode) return false;
        if (pensum === "100" && job.workloadMax !== 100) return false;
        if (pensum === "80" && (job.workloadMax ?? 0) < 80) return false;
        if (pensum === "part" && (job.workloadMax === null || job.workloadMax > 60)) return false;
        if (radius !== "all") {
          const km = distanceOf(job);
          if (km === null || km > Number(radius)) return false;
        }
        if (freshness === "added_today" && dayKey(job.firstSeenAt, timezone) !== today) return false;
        if (freshness === "older7" && now - new Date(job.firstSeenAt).getTime() < 7 * 86_400_000) return false;
        if (["24h", "3d", "7d"].includes(freshness)) {
          const ageDays = (now - sortTime(job)) / 86_400_000;
          if (freshness === "24h" && ageDays > 1) return false;
          if (freshness === "3d" && ageDays > 3) return false;
          if (freshness === "7d" && ageDays > 7) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const score = rank(b) - rank(a);
        if (sort === "distance") return (distanceOf(a) ?? 9999) - (distanceOf(b) ?? 9999) || score;
        return sort === "skills" ? score || sortTime(b) - sortTime(a) : sortTime(b) - sortTime(a) || score;
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- distanceOf derives from originPlace
  }, [jobs, query, source, area, freshness, workflow, favoriteOnly, now, sort, minScore, roleArea, workMode, pensum, radius, originPlace, timezone, today]);
  const kindCounts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, filteredBase.filter((job) => job.sourceKind === k).length])) as Record<SourceKind, number>, [filteredBase]);
  const filtered = useMemo(() => (kind === "all" ? filteredBase : filteredBase.filter((job) => job.sourceKind === kind)), [filteredBase, kind]);

  const shown = filtered.slice(0, visible);
  const groups = groupDays ? groupByDay(shown, timezone, now) : [{ key: "all", daysAgo: -1, items: shown }];
  const filteredRemovable = filtered.filter((job) => job.removable);
  const olderThan = (days: number) => filteredRemovable.filter((job) => now - new Date(job.firstSeenAt).getTime() >= days * 86_400_000).map((job) => job.id);

  const appliedCount = jobs.filter((j) => ACTIVE_STATUSES.includes(j.applicationStatus)).length;
  const favoritesCount = jobs.filter((j) => j.isFavorite).length;
  const scored = jobs.filter((j) => j.score !== null);
  const compatible = jobs.filter((j) => j.matchState !== null).length;
  const bestScore = scored.length ? Math.max(...scored.map((j) => j.score ?? 0)) : null;
  const addedToday = jobs.filter((job) => dayKey(job.firstSeenAt, timezone) === today).length;

  // Hero shortcuts: reset to a clean view, apply one lens and bring the list into view.
  const focus = (apply: () => void) => {
    resetFilters(); apply();
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  // Real counters of what the radar holds per origin (pasted and linked offers included), with today's arrivals. (pasted and linked offers included), with today's arrivals.
  const origins = KINDS.map((k) => {
    const items = jobs.filter((job) => job.sourceKind === k);
    return { key: k, label: t(KIND_LABELS[k]), count: items.length, today: items.filter((job) => dayKey(job.firstSeenAt, timezone) === today).length,
      onClick: () => focus(() => { setKind(k); setMinScore("all"); }) };
  });
  const metrics = [
    { key: "compatible", value: matchingReady ? compatible : jobs.length, label: t(matchingReady ? "Ofertas para revisar" : "Ofertas disponibles"), hint: matchingReady ? `${scored.length} ${t("con porcentaje")} · ${compatible - scored.length} ${t("por verificar")}` : t("Ver ofertas"), onClick: () => focus(() => setMinScore(matchingReady ? "match" : "all")) },
    { key: "best", value: bestScore === null ? "—" : `${bestScore}%`, label: t("Mejor encaje"), hint: t("Ver las de mayor encaje"), onClick: () => focus(() => { setMinScore("all"); setSort("skills"); setGroupDays(false); }), disabled: bestScore === null },
    { key: "favorites", value: favoritesCount, label: t("Favoritas"), hint: t("Ver favoritas"), onClick: () => focus(() => setFavoriteOnly(true)), disabled: !favoritesCount },
    { key: "active", value: appliedCount, label: t("En proceso en este radar"), hint: t("Ver candidaturas en curso"), onClick: () => focus(() => setWorkflow("active")), disabled: !appliedCount },
  ];

  const dayLabel = (key: string, daysAgo: number) => {
    const date = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
    if (daysAgo === 0) return `${t("Hoy")} · ${date}`;
    if (daysAgo === 1) return `${t("Ayer")} · ${date}`;
    return date.charAt(0).toUpperCase() + date.slice(1);
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      {error && <p role="alert" className="rounded-xl border border-error bg-error-container/40 p-3 text-sm text-error">{t(error)}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      <RadarHero t={t} live={live} profileName={profileName} lastRunLabel={dateTime(lastRun?.completed_at ?? lastRun?.started_at ?? null, timezone, locale)}
        addedToday={addedToday} origins={origins} metrics={metrics}
        onShowToday={() => focus(() => { setFreshness("added_today"); setMinScore("all"); })} />

      {!matchingReady && <section aria-label={t("Personaliza tu búsqueda")} className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-slate-700">
        <h2 className="font-semibold text-slate-950">{t("Personaliza tu búsqueda")}</h2>
        <p className="mt-2">{t(profileName ? "Selecciona tus habilidades en el perfil para calcular coincidencias. Mientras tanto, puedes explorar el catálogo." : "Explora el catálogo público sin conectar un buzón. Crea tu perfil y selecciona tus habilidades para recibir coincidencias personalizadas.")}</p>
        <Link href="/profile/professional-profiles" className="mt-3 inline-block font-semibold text-blue-800 underline">{t("Configurar mi perfil")}</Link>
      </section>}

      <div className="flex gap-2 lg:hidden">
        <input aria-label={t("Buscar ofertas")} value={query} onChange={(e) => setQuery(e.target.value)} onPaste={onSearchPaste} placeholder={t("Buscar puesto, empresa, skill… o pegar enlace o texto de una oferta")} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm shadow-sm outline-none ring-blue-500 focus:ring-2" />
        <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-controls="job-filters" className={`flex shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-sm ${showFilters || activeFilters ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-700"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          {t("Filtros")}{activeFilters ? <span className="rounded-full bg-blue-700 px-1.5 text-[11px] text-white">{activeFilters}</span> : null}
        </button>
      </div>
      {/^https?:\/\/\S+$/i.test(query.trim()) && <AddJobLink key={query.trim()} initialUrl={query.trim()} autoRead compact />}
      {pastedText && <AddJobLink key={pastedText} initialText={pastedText} autoRead compact />}

      <div id="job-filters" className={`${showFilters ? "flex" : "hidden"} flex-col gap-3 lg:flex`}>
        <section aria-label={t("Filtros")} className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm [&>input]:min-w-0 [&>input]:w-full [&>select]:min-w-0 [&>select]:w-full sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          <input aria-label={t("Buscar ofertas")} value={query} onChange={(e) => setQuery(e.target.value)} onPaste={onSearchPaste} placeholder={t("Buscar puesto, empresa, skill… o pegar enlace o texto de una oferta")} className="hidden rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-blue-500 transition focus:ring-2 md:col-span-2 lg:block" />
          <select aria-label={t("Localidad")} value={area} onChange={(e) => setArea(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las localidades")}</option>{areas.map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label={t("Fuente")} value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las fuentes")}</option>{sourceNames.map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label={t("Fecha")} value={freshness} onChange={(e) => setFreshness(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
            <option value="all">{t("Todas las fechas")}</option><option value="added_today">{t("Añadidas hoy a JobPilot")}</option><option value="24h">{t("Últimas 24 h")}</option><option value="3d">{t("Últimos 3 días")}</option><option value="7d">{t("Última semana")}</option><option value="older7">{t("Más de 7 días en JobPilot")}</option>
          </select>
          <select aria-label={t("Estado")} value={workflow} onChange={(e) => setWorkflow(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todo el pipeline")}</option><option value="active">{t("En proceso")}</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
          <button type="button" onClick={() => setFavoriteOnly((v) => !v)} aria-pressed={favoriteOnly} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${favoriteOnly ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-700"}`}>{favoriteOnly ? t("★ Solo favoritas") : t("☆ Favoritas")}</button>
        </section>

        <section aria-label={t("Más filtros")} className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm [&>label]:min-w-0 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Compatibilidad")}
            <select value={minScore} onChange={(e) => setMinScore(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="match">{t("Coinciden o están por analizar")}</option><option value="unverified">{t("Por verificar")}</option><option value="80">{t("Encaje alto (≥ 80 %)")}</option><option value="50">{t("Encaje medio o alto (≥ 50 %)")}</option><option value="all">{t("Todas las ofertas")}</option></select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Área profesional")}
            <select value={roleArea} onChange={(e) => setRoleArea(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las áreas")}</option>{roleAreas.map((x) => <option key={x} value={x}>{t(x)}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Distancia desde")}
            <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">{ORIGIN_PLACES.map((place) => <option key={place.name} value={place.name}>{place.name}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Radio")}
            <select value={radius} onChange={(e) => setRadius(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Sin límite")}</option>{["10", "25", "50", "75", "100", "150"].map((km) => <option key={km} value={km}>{`≤ ${km} km`}</option>)}</select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Modalidad")}
            <select value={workMode} onChange={(e) => setWorkMode(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas")}</option><option value="onsite">{t("Presencial")}</option><option value="hybrid">{t("Híbrido")}</option><option value="remote">{t("Remoto")}</option></select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Pensum")}
            <select value={pensum} onChange={(e) => setPensum(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Cualquiera")}</option><option value="100">100 %</option><option value="80">{t("80 % o más")}</option><option value="part">{t("Parcial (≤ 60 %)")}</option></select></label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Ordenar por")}
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="recent">{t("Más recientes")}</option><option value="skills">{t("Mayor compatibilidad")}</option><option value="distance">{t("Más cerca")}</option></select></label>
        </section>
      </div>

      <div ref={resultsRef} className="flex scroll-mt-4 flex-col gap-2">
        <div role="group" aria-label={t("Origen de las ofertas")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(["all", ...KINDS] as const).map((value) => {
            const count = value === "all" ? filteredBase.length : kindCounts[value];
            const active = kind === value;
            return (
              <button key={value} type="button" aria-pressed={active} onClick={() => setKind(value)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition ${active ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
                {value === "all" ? t("Todas") : t(KIND_LABELS[value])} <span className={`tabular-nums ${active ? "text-slate-300" : "text-slate-500"}`}>{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/70 px-3 py-2 text-sm text-slate-600">
          <span><strong className="text-slate-950">{filtered.length}</strong> {t("ofertas encontradas")}{radius !== "all" || sort === "distance" ? ` · ${t("distancia aproximada en línea recta desde")} ${origin}` : ""}</span>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={t("Vista")} className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
              {(["list", "cards"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={view === value} onClick={() => chooseView(value)}
                  className={`rounded-md px-2.5 py-1 font-semibold ${view === value ? "bg-white text-slate-950 shadow-sm" : "text-slate-600"}`}>{value === "list" ? t("Lista") : t("Tarjetas")}</button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={groupDays} onChange={(e) => setGroupDays(e.target.checked)} className="h-4 w-4 accent-blue-600" />{t("Agrupar por día")}
            </label>
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <span className="sr-only">{t("Selección rápida")}</span>
              <select value="" disabled={!filteredRemovable.length} onChange={(e) => {
                const choice = e.target.value;
                if (choice === "all") setMany(filteredRemovable.map((job) => job.id), true);
                if (choice === "7") setMany(olderThan(7), true);
                if (choice === "14") setMany(olderThan(14), true);
                if (choice === "none") clearSelection();
              }} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs disabled:opacity-50">
                <option value="" disabled>{t("Seleccionar…")}</option>
                <option value="all">{t("Todas las de esta vista")} ({filteredRemovable.length})</option>
                <option value="7">{t("Con 7+ días en JobPilot")} ({olderThan(7).length})</option>
                <option value="14">{t("Con 14+ días en JobPilot")} ({olderThan(14).length})</option>
                <option value="none">{t("Quitar selección")}</option>
              </select>
            </label>
            {(hiddenCount > 0 || viewHidden) && (
              <button type="button" aria-pressed={viewHidden} onClick={() => { clearSelection(); setShowHidden((value) => !value); }}
                className={`rounded-lg border px-2 py-1 text-xs font-medium ${viewHidden ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
                {viewHidden ? t("← Volver al radar") : `${t("Ocultas")} (${hiddenCount})`}
              </button>
            )}
            <button type="button" onClick={resetFilters} className="text-xs font-medium text-blue-700 underline">{t("Limpiar filtros")}</button>
          </div>
        </div>
        <details className="text-xs text-slate-500">
          <summary className="cursor-pointer font-medium text-slate-600">{t("¿Cómo se calcula el encaje?")}</summary>
          <div className="mt-2 flex flex-col gap-2">
            <MatchLegend t={t} />
            <p>{t("La coincidencia compara el puesto objetivo y las habilidades; no estima la probabilidad de contratación. Consulta los idiomas, la experiencia y la ubicación en el anuncio original.")}{" "}<Link href="/profile/professional-profiles" className="font-medium text-blue-700 underline">{t("Revisar mi perfil")}</Link></p>
          </div>
        </details>
      </div>

      {groups.map((group, index) => {
        const groupDeletable = group.items.filter((job) => job.removable).map((job) => job.id);
        const groupSelected = groupDeletable.filter((id) => selected.has(id)).length;
        const label = groupDays ? dayLabel(group.key, group.daysAgo) : t("Resultados");
        // Newest day open by default; a click flips any day.
        const open = !groupDays || (index === 0) !== toggledDays.has(group.key);
        const flip = () => setToggledDays((current) => { const next = new Set(current); if (next.has(group.key)) next.delete(group.key); else next.add(group.key); return next; });
        // Inside a day, offers are sorted into their origin when several origins are shown.
        const sections = kind === "all" ? KINDS.map((k) => ({ k, items: group.items.filter((job) => job.sourceKind === k) })).filter((section) => section.items.length) : [{ k: kind, items: group.items }];
        const bySource = sections.length > 1;
        const cards = (items: RadarJob[]) => (
          <div className={view === "list" ? "flex flex-col gap-2" : "grid gap-4 xl:grid-cols-2"}>
            {items.map((job) => (
              <JobCard key={job.id} job={job} t={t} locale={locale} now={now} distance={distanceOf(job)} selected={selected.has(job.id)} pending={pending} preparing={preparing === job.id} askPosting={askPosting === job.id} compact={view === "list"}
                onSelect={(id, value) => setMany([id], value)}
                onFavorite={(item) => run(() => toggleFavorite(item.id, !item.isFavorite))}
                onStatus={(item, status) => run(() => setApplicationStatus(item.id, status))}
                onPrepare={prepare}
                onDelete={(item) => remove([item.id])}
                onRestore={(item) => restore([item.id])}
                onVerify={verify} />
            ))}
          </div>
        );
        return (
          <section key={group.key} aria-label={label} className="flex flex-col gap-2">
            {groupDays && (
              <header className="flex items-center gap-2 border-b border-slate-200 pb-1.5">
                {groupDeletable.length > 0 && (
                  <input type="checkbox" aria-label={`${t("Seleccionar todas de")} ${label}`}
                    checked={groupSelected === groupDeletable.length}
                    ref={(el) => { if (el) el.indeterminate = groupSelected > 0 && groupSelected < groupDeletable.length; }}
                    onChange={(e) => setMany(groupDeletable, e.target.checked)} className="h-5 w-5 cursor-pointer accent-blue-600" />
                )}
                <button type="button" onClick={flip} aria-expanded={open} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left">
                  <h2 className="text-base font-semibold text-slate-950">{label}</h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{group.items.length} {t(group.items.length === 1 ? "oferta" : "ofertas")}</span>
                  {bySource && !open && <span className="text-xs text-slate-500">{sections.map((section) => `${t(KIND_LABELS[section.k])} ${section.items.length}`).join(" · ")}</span>}
                  {group.daysAgo >= 7 && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{t("Llevan una semana o más en JobPilot")}</span>}
                  <svg viewBox="0 0 24 24" aria-hidden="true" className={`ml-auto h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </button>
              </header>
            )}
            {open && (bySource
              ? sections.map((section) => (
                <div key={section.k} className="flex flex-col gap-2">
                  <h3 className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t(KIND_LABELS[section.k])} · {section.items.length}</h3>
                  {cards(section.items)}
                </div>
              ))
              : cards(group.items))}
          </section>
        );
      })}

      {filtered.length > visible && <button type="button" onClick={() => setPage({ key: filtersKey, count: visible + PAGE_SIZE })} className="mx-auto rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{t("Mostrar más")} ({filtered.length - visible})</button>}
      {!filtered.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><p>{t(jobs.length === 0 ? "No hay ofertas recientes disponibles. La actualización del catálogo puede estar pendiente." : "No hay resultados con estos filtros. Esto no significa que no existan ofertas en el catálogo.")}</p>
        {jobs.length > 0 && <button type="button" onClick={() => { resetFilters(); setMinScore("all"); }} className="mt-3 font-semibold text-blue-800 underline">{t("Explorar todas las ofertas")}</button>}
      </div>}
      <p className="text-xs text-slate-500">{t("Cobertura actual: Canonical, Grafana Labs, GitLab y ofertas de SGS, Accor y la Administración de Liechtenstein en Suiza y Liechtenstein. Tus importaciones personales solo son visibles para ti. El catálogo todavía no cubre todos los sectores ni países.")}{" "}{t("Fuente:")}{" "}<a href="https://www.greenhouse.com" target="_blank" rel="noreferrer" className="underline">{t("Greenhouse")}</a>{" · "}<a href="https://www.smartrecruiters.com" target="_blank" rel="noreferrer" className="underline">SmartRecruiters</a>{" "}{t("· Recopilación diaria. La disponibilidad puede cambiar después de la comprobación.")}</p>

      {selection.length > 0 && (
        <div role="region" aria-label={t("Selección")} className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-950 px-4 py-3 text-sm text-white shadow-2xl lg:bottom-6">
          <span className="font-semibold">{selection.length} {t(selection.length === 1 ? "oferta seleccionada" : "ofertas seleccionadas")}</span>
          {viewHidden ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={pending} onClick={() => restore(selection)} className="rounded-lg bg-blue-600 px-3 py-2 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">{pending ? t("Restaurando…") : t("Restaurar seleccionadas")}</button>
              <button type="button" onClick={clearSelection} className="rounded-lg px-3 py-2 font-medium hover:bg-white/10">{t("Quitar selección")}</button>
            </div>
          ) : confirmBulk ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-200">
                {selectionDeletes > 0 && `${selectionDeletes} ${t(selectionDeletes === 1 ? "se elimina definitivamente." : "se eliminan definitivamente.")} `}
                {selection.length - selectionDeletes > 0 && `${selection.length - selectionDeletes} ${t(selection.length - selectionDeletes === 1 ? "se oculta solo para ti (puedes restaurarla)." : "se ocultan solo para ti (puedes restaurarlas).")}`}
              </span>
              <button type="button" disabled={pending} onClick={() => remove(selection)} className="rounded-lg bg-red-600 px-3 py-2 font-semibold hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50">{pending ? t("Eliminando…") : `${t("Sí, eliminar")} ${selection.length}`}</button>
              <button type="button" disabled={pending} onClick={() => setConfirmBulk(false)} className="rounded-lg px-3 py-2 font-medium hover:bg-white/10">{t("Cancelar")}</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setConfirmBulk(true)} className="rounded-lg bg-red-600 px-3 py-2 font-semibold hover:bg-red-500">{t("Eliminar seleccionadas")}</button>
              <button type="button" onClick={clearSelection} className="rounded-lg px-3 py-2 font-medium hover:bg-white/10">{t("Quitar selección")}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
