"use client";
import { useI18n, useLocale } from "@/lib/i18n/provider";


import { useEffect, useMemo, useState, useTransition } from "react";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { deleteJob, setApplicationStatus, toggleFavorite } from "@/app/(dashboard)/jobs/actions";
import { prepareApplication } from "@/app/(dashboard)/applications/package-actions";
import { ORIGIN_PLACES, distanceKm, type WorkMode } from "@/lib/catalogue/places";
import { AddJobLink } from "./add-job-link";

const PAGE_SIZE = 40;

type Job = {
  id: string;
  position: string;
  company: string;
  location: string;
  contractType: string | null;
  workload: string | null;
  skills: string[];
  datePosted: string | null;
  firstSeenAt: string;
  salary: string | null;
  sourceName: string;
  directJobUrl: string;
  verifiedAt: string;
  summary: string | null;
  score: number | null;
  recommendation: string | null;
  whyMatch: string | null;
  isFavorite: boolean;
  applicationStatus: string;
  packageId: string | null;
  deletable: boolean;
  area: string | null;
  coords: { lat: number; lon: number } | null;
  workMode: WorkMode;
  workloadMax: number | null;
};

type Source = {
  slug: string;
  name: string;
  ingestion_mode: string;
  status: string;
  last_ingested_at: string | null;
};

type LastRun = {
  started_at: string;
  completed_at: string | null;
  jobs_discovered: number;
  jobs_validated: number;
  jobs_active: number;
};

type Props = {
  homePlace: string | null;
  matchingReady: boolean;
  ingestionStatus: string | null; profileName: string; timezone: string; jobSort: "recent" | "skills"; now: number; initialQuery?: string; jobs: Job[]; sources: Source[]; lastRun: LastRun | null };

const STATUS_LABELS: Record<string, string> = {
  not_applied: "Sin aplicar",
  preparing: "Preparando",
  applied: "Aplicado",
  interview: "Entrevista",
  rejected: "Rechazado",
  offer: "Oferta",
};

function relativeDate(value: string | null, locale: string) {
  if (!value) return "No verificada";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function detectedDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function dateTime(value: string | null, timezone: string, locale: string) {
  if (!value) return "Nunca";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
}

/** Days since publication (or first sighting when the portal gives no date), as "hoy", "hace 4 días"… */
function ageOf(job: Pick<Job, "datePosted" | "firstSeenAt">, now: number, locale: string) {
  const posted = job.datePosted ? new Date(`${job.datePosted}T12:00:00`).getTime() : null;
  const days = Math.max(0, Math.floor((now - (posted ?? new Date(job.firstSeenAt).getTime())) / 86_400_000));
  return { posted: posted !== null, days, text: new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day") };
}

function areaFor(job: Job) {
  return job.location;
}

export function JobIntelligenceDashboard({ homePlace, matchingReady, jobs, sources, lastRun, ingestionStatus, profileName, timezone, jobSort, now, initialQuery = "" }: Props) {
  const t = useI18n();
  const locale=useLocale();
  const router = useRouter();
  useEffect(() => { const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 300000); return () => clearInterval(timer); }, [router]);
  const catalogueSources = sources.filter(source => ["greenhouse", "smartrecruiters"].includes(source.slug));
  const live = ingestionStatus === "success" && catalogueSources.length === 2 && catalogueSources.every(source => source.last_ingested_at && now - new Date(source.last_ingested_at).getTime() < 48 * 60 * 60 * 1000);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(initialQuery);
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
  const filtersKey = [query, source, area, freshness, workflow, favoriteOnly, minScore, roleArea, origin, radius, workMode, pensum, sort].join("|");
  const [page, setPage] = useState({ key: "", count: PAGE_SIZE });
  const visible = page.key === filtersKey ? page.count : PAGE_SIZE;
  const [showFilters, setShowFilters] = useState(false);
  const activeFilters = [source !== "all", area !== "all", freshness !== "all", workflow !== "all", favoriteOnly, minScore !== defaultScore, roleArea !== "all", radius !== "all", workMode !== "all", pensum !== "all"].filter(Boolean).length;
  const resetFilters = () => { setQuery(""); setSource("all"); setArea("all"); setFreshness("all"); setWorkflow("all"); setFavoriteOnly(false); setMinScore(defaultScore); setRoleArea("all"); setRadius("all"); setWorkMode("all"); setPensum("all"); setSort(jobSort); };
  const originPlace = ORIGIN_PLACES.find((place) => place.name === origin) ?? null;
  const distanceOf = (job: Job) => (originPlace && job.coords ? distanceKm(originPlace, job.coords) : null);
  const [pending, startTransition] = useTransition();

  const [preparing, setPreparing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const remove = (jobId: string) => startTransition(async () => {
    setError(""); setConfirmDelete(null);
    const result = await deleteJob(jobId);
    if (!result.success) { setError(result.error); return; }
    router.refresh();
  });
  const prepare = (jobId: string) => startTransition(async () => {
    setError(""); setPreparing(jobId);
    const result = await prepareApplication(jobId);
    setPreparing(null);
    if (!result.success) { setError(result.error); return; }
    router.push(`/applications/package/${result.data}`);
  });
  const run = (action: () => Promise<void>) => startTransition(async () => { setError(""); try { await action(); } catch { setError(t("No se pudo guardar el cambio. Inténtalo de nuevo.")); } });

  const areas = useMemo(() => Array.from(new Set(jobs.map(areaFor))).sort(), [jobs]);
  const sourceNames = useMemo(() => Array.from(new Set(jobs.map((j) => j.sourceName))).sort(), [jobs]);
  const roleAreas = useMemo(() => Array.from(new Set(jobs.map((j) => j.area).filter((a): a is string => Boolean(a)))).sort(), [jobs]);

  const filtered = useMemo(() => {
    const snapshotTime = now;
    return jobs
      .filter((job) => {
        const haystack = `${job.position} ${job.company} ${job.location} ${job.skills.join(" ")}`.toLowerCase();
        if (query && !/^https?:\/\//i.test(query.trim()) && !haystack.includes(query.toLowerCase())) return false;
        if (source !== "all" && job.sourceName !== source) return false;
        if (area !== "all" && areaFor(job) !== area) return false;
        if (workflow !== "all" && job.applicationStatus !== workflow) return false;
        if (favoriteOnly && !job.isFavorite) return false;
        // "Solo compatibles" is the default view; favourites and pipeline filters are explicit choices
        // and must show the user's own jobs even when they do not match the active profile.
        if (minScore === "match" && job.score === null && !favoriteOnly && workflow === "all") return false;
        if (minScore !== "match" && minScore !== "all" && (job.score ?? -1) < Number(minScore)) return false;
        if (roleArea !== "all" && job.area !== roleArea) return false;
        if (workMode !== "all" && job.workMode !== workMode) return false;
        if (pensum === "100" && job.workloadMax !== 100) return false;
        if (pensum === "80" && (job.workloadMax ?? 0) < 80) return false;
        if (pensum === "part" && (job.workloadMax === null || job.workloadMax > 60)) return false;
        if (radius !== "all") {
          const km = distanceOf(job);
          if (km === null || km > Number(radius)) return false;
        }
        if (freshness !== "all") {
          const baseline = job.datePosted ? new Date(`${job.datePosted}T12:00:00`).getTime() : new Date(job.firstSeenAt).getTime();
          const ageDays = (snapshotTime - baseline) / 86_400_000;
          if (freshness === "24h" && ageDays > 1) return false;
          if (freshness === "3d" && ageDays > 3) return false;
          if (freshness === "7d" && ageDays > 7) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ad = a.datePosted ? new Date(`${a.datePosted}T12:00:00`).getTime() : new Date(a.firstSeenAt).getTime();
        const bd = b.datePosted ? new Date(`${b.datePosted}T12:00:00`).getTime() : new Date(b.firstSeenAt).getTime();
        const score = (b.score ?? -1) - (a.score ?? -1);
        if (sort === "distance") return (distanceOf(a) ?? 9999) - (distanceOf(b) ?? 9999) || score;
        return sort === "skills" ? score || bd - ad : bd - ad || score;
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- distanceOf derives from originPlace
  }, [jobs, query, source, area, freshness, workflow, favoriteOnly, now, sort, minScore, roleArea, workMode, pensum, radius, originPlace]);

  const appliedCount = jobs.filter((j) => ["applied", "interview", "offer"].includes(j.applicationStatus)).length;
  const favoritesCount = jobs.filter((j) => j.isFavorite).length;

  return (
    <div className="flex flex-col gap-6">
      {error && <p role="alert" className="rounded border border-error p-3 text-error">{t(error)}</p>}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-300">{t("JobPilot Intelligence Engine ·")}{" "}{live ? t("Actualización automática diaria") : t("Actualización pendiente")}</p>
            <p className="mt-3 text-sm text-blue-200">{profileName || t("Selecciona un perfil profesional")}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:mt-3 sm:text-4xl">{t("Tu radar diario de empleo")}</h1>
            <p className="mt-3 hidden max-w-2xl text-sm leading-6 text-slate-300 sm:block">{t("Explora ofertas públicas y tus importaciones privadas. Las coincidencias se calculan con tu perfil; no son una garantía de contratación.")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[430px]">
            <Metric value={matchingReady ? jobs.filter((j) => j.score !== null).length : jobs.length} label={t(matchingReady ? "Compatibles verificadas" : "Ofertas disponibles")} />
            <Metric value={jobs.some((j) => j.score !== null) ? Math.max(...jobs.map((j) => j.score ?? 0), 0) + "%" : "—"} label={t("Encaje estimado")} />
            <Metric value={favoritesCount} label={t("Favoritas")} />
            <Metric value={appliedCount} label={t("En proceso")} />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3 text-xs text-slate-300">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Última ingesta:")}{" "}{dateTime(lastRun?.completed_at ?? lastRun?.started_at ?? null, timezone, locale)}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Descubiertas:")}{" "}{lastRun?.jobs_discovered ?? 0}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Validadas:")}{" "}{lastRun?.jobs_validated ?? 0}</span>
        </div>
      </section>

      {!matchingReady && <section aria-label={t("Personaliza tu búsqueda")} className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-slate-700">
        <h2 className="font-semibold text-slate-950">{t("Personaliza tu búsqueda")}</h2>
        <p className="mt-2">{t(profileName ? "Selecciona tus habilidades en el perfil para calcular coincidencias. Mientras tanto, puedes explorar el catálogo." : "Explora el catálogo público sin conectar un buzón. Crea tu perfil y selecciona tus habilidades para recibir coincidencias personalizadas.")}</p>
        <Link href="/profile/professional-profiles" className="mt-3 inline-block font-semibold text-blue-800 underline">{t("Configurar mi perfil")}</Link>
      </section>}
      <p className="text-sm text-slate-600">{t("Cobertura actual: Canonical, Grafana Labs, GitLab y ofertas de SGS, Accor y la Administración de Liechtenstein en Suiza y Liechtenstein. Tus importaciones personales solo son visibles para ti. El catálogo todavía no cubre todos los sectores ni países.")}</p>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {catalogueSources.map((s) => (
          <div key={s.slug} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{s.name}</p>
                <p className="mt-1 text-xs text-slate-500">{s.ingestion_mode} · {dateTime(s.last_ingested_at, timezone, locale)}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${s.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{live ? t("Automática") : t("Pendiente")}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="flex gap-2 lg:hidden">
        <input aria-label={t("Buscar ofertas")} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Buscar puesto, empresa, skill… o pegar enlace")} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm shadow-sm outline-none ring-blue-500 focus:ring-2" />
        <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-controls="job-filters" className={`flex shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-sm ${showFilters || activeFilters ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-700"}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          {t("Filtros")}{activeFilters ? <span className="rounded-full bg-blue-700 px-1.5 text-[11px] text-white">{activeFilters}</span> : null}
        </button>
      </div>
      {/^https?:\/\/\S+$/i.test(query.trim()) && <AddJobLink key={query.trim()} initialUrl={query.trim()} autoRead compact />}
      <div id="job-filters" className={`${showFilters ? "flex" : "hidden"} flex-col gap-3 lg:flex`}>
      <section className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm [&>input]:min-w-0 [&>input]:w-full [&>select]:min-w-0 [&>select]:w-full sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <input aria-label={t("Buscar ofertas")} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Buscar puesto, empresa, skill… o pegar enlace")} className="hidden rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-blue-500 transition focus:ring-2 md:col-span-2 lg:block" />
        <select aria-label={t("Localidad")} value={area} onChange={(e) => setArea(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las localidades")}</option>{areas.map((x) => <option key={x}>{x}</option>)}</select>
        <select aria-label={t("Fuente")} value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las fuentes")}</option>{sourceNames.map((x) => <option key={x}>{x}</option>)}</select>
        <select aria-label={t("Fecha")} value={freshness} onChange={(e) => setFreshness(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todas las fechas")}</option><option value="24h">{t("Últimas 24 h")}</option><option value="3d">{t("Últimos 3 días")}</option><option value="7d">{t("Última semana")}</option></select>
        <select aria-label={t("Estado")} value={workflow} onChange={(e) => setWorkflow(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="all">{t("Todo el pipeline")}</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select>
        <button type="button" onClick={() => setFavoriteOnly((v) => !v)} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${favoriteOnly ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-700"}`}>{favoriteOnly ? t("★ Solo favoritas") : t("☆ Favoritas")}</button>
      </section>


      <section className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm [&>label]:min-w-0 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">{t("Compatibilidad")}
          <select value={minScore} onChange={(e) => setMinScore(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"><option value="match">{t("Solo compatibles")}</option><option value="75">{t("Encaje alto (≥ 75 %)")}</option><option value="55">{t("Encaje medio o alto (≥ 55 %)")}</option><option value="all">{t("Todas las ofertas")}</option></select></label>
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
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span>{filtered.length} {t("ofertas encontradas")}{radius !== "all" || sort === "distance" ? ` · ${t("distancia aproximada en línea recta desde")} ${origin}` : ""}</span>
        <button type="button" onClick={resetFilters} className="font-medium text-blue-700 underline">{t("Limpiar filtros")}</button>
      </div>
      <p className="text-sm text-slate-600">{t("La coincidencia compara el puesto objetivo y las habilidades; no estima la probabilidad de contratación. Consulta los idiomas, la experiencia y la ubicación en el anuncio original.")}{" "}<Link href="/profile/professional-profiles" className="font-medium text-blue-700 underline">{t("Revisar mi perfil")}</Link></p>
      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.slice(0, visible).map((job) => (
          <article key={job.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-blue-700">{job.company}</p>
                  {job.isFavorite && <span className="text-amber-500">★</span>}
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{job.position}</h2>
                <p className="mt-2 text-sm text-slate-500">{job.location} · {job.workload ?? t("Pensum no indicado")} · {job.contractType ?? t("Contrato no indicado")}</p>
              </div>
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-lg font-bold text-white">{job.score === null ? "—" : `${job.score}%`}</div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {(() => { const age = ageOf(job, now, locale); return (
                <span title={`${t("Publicada:")} ${t(relativeDate(job.datePosted, locale))} · ${t("Detectada:")} ${detectedDate(job.firstSeenAt, locale)}`} className={`rounded-full px-2.5 py-1 font-semibold ${age.days > 30 ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"}`}>{age.posted ? t("Publicada") : t("Detectada")} {age.text}</span>
              ); })()}
              {job.datePosted && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{t("Detectada:")}{" "}{detectedDate(job.firstSeenAt, locale)}</span>}
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{areaFor(job)}{distanceOf(job) !== null ? ` · ≈ ${distanceOf(job)} km` : ""}</span>
              {job.workMode === "remote" && <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{t("Remoto")}</span>}
              {job.workMode === "hybrid" && <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">{t("Híbrido")}</span>}
              {job.area && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{t(job.area)}</span>}
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{job.sourceName}</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">{t("Enlace comprobado:")}{" "}{dateTime(job.verifiedAt, timezone, locale)}</span>
              <span className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-700">{t(STATUS_LABELS[job.applicationStatus] ?? job.applicationStatus)}</span>
              {job.salary && <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">{job.salary}</span>}
            </div>

            {job.summary && <p className="mt-4 text-sm leading-6 text-slate-600">{job.summary}</p>}
            {job.whyMatch && <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700"><span className="font-semibold text-slate-950">{t("Habilidades coincidentes / requeridas y objetivo:")}</span>{job.whyMatch}</div>}

            <div className="mt-4 flex flex-wrap gap-2">
              {job.skills.slice(0, 6).map((skill) => <span key={skill} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600">{skill}</span>)}
            </div>

            <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <button disabled={pending} type="button" onClick={() => run(() => toggleFavorite(job.id, !job.isFavorite))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{job.isFavorite ? t("★ Guardada") : t("☆ Guardar")}</button>
                {job.deletable && (confirmDelete === job.id ? (
                  <span className="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2 py-1 text-sm text-red-800">
                    {t("¿Eliminar?")}
                    <button type="button" disabled={pending} onClick={() => remove(job.id)} className="rounded-lg bg-red-600 px-2 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-50">{t("Sí")}</button>
                    <button type="button" disabled={pending} onClick={() => setConfirmDelete(null)} className="rounded-lg px-2 py-1 font-medium hover:bg-red-100">{t("No")}</button>
                  </span>
                ) : (
                  <button type="button" disabled={pending} onClick={() => setConfirmDelete(job.id)} aria-label={`${t("Eliminar oferta")}: ${job.position}`} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{t("Eliminar")}</button>
                ))}
                <select aria-label={`${t("Estado")}: ${job.position}`} disabled={pending} value={job.applicationStatus} onChange={(e) => run(() => setApplicationStatus(job.id, e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">
                  {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {job.packageId
                  ? <Link href={`/applications/package/${job.packageId}`} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800">{t("Ver candidatura")}</Link>
                  : <button type="button" disabled={pending} onClick={() => prepare(job.id)} className="rounded-xl bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">{preparing === job.id ? t("Preparando CV y carta…") : t("Preparar candidatura")}</button>}
                <a href={job.directJobUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-blue-700">{t("Ver puesto verificado ↗")}</a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {filtered.length > visible && <button type="button" onClick={() => setPage({ key: filtersKey, count: visible + PAGE_SIZE })} className="mx-auto rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{t("Mostrar más")} ({filtered.length - visible})</button>}
      {!filtered.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500"><p>{t(jobs.length === 0 ? "No hay ofertas recientes disponibles. La actualización del catálogo puede estar pendiente." : "No hay resultados con estos filtros. Esto no significa que no existan ofertas en el catálogo.")}</p>
        {jobs.length > 0 && <button type="button" onClick={() => { resetFilters(); setMinScore("all"); }} className="mt-3 font-semibold text-blue-800 underline">{t("Explorar todas las ofertas")}</button>}
      </div>}
      <p className="text-xs text-slate-500">{t("Fuente:")}{" "}<a href="https://www.greenhouse.com" target="_blank" rel="noreferrer" className="underline">{t("Greenhouse")}</a>{" · "}<a href="https://www.smartrecruiters.com" target="_blank" rel="noreferrer" className="underline">SmartRecruiters</a>{" "}{t("· Recopilación diaria. La disponibilidad puede cambiar después de la comprobación.")}</p>
    </div>
  );
}

function Metric({ value, label }: { value: string | number; label: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-3"><div className="text-2xl font-bold">{value}</div><div className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">{label}</div></div>;
}
