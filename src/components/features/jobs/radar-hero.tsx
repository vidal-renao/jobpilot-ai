"use client";
import Link from "next/link";

type Metric = { key: string; value: string | number; label: string; hint: string; onClick: () => void; disabled?: boolean };

type Props = {
  t: (key: string) => string;
  live: boolean;
  lastRunLabel: string;
  profileName: string;
  addedToday: number;
  /** Jobs per origin (e-mail alerts, added by the user, catalogue), counted from what the radar really holds. */
  origins: { key: string; label: string; count: number; today: number; onClick: () => void }[];
  metrics: Metric[];
  onShowToday: () => void;
};

/** Radar header: live status, profile and metrics that jump straight to the matching offers. */
export function RadarHero({ t, live, lastRunLabel, profileName, addedToday, origins, metrics, onShowToday }: Props) {
  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-slate-950 p-4 text-white shadow-lg sm:p-6">
      {/* Decorative radar: concentric rings with a slow sweep (disabled for reduced motion). */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 h-96 w-96 opacity-40 sm:-right-10">
        <div className="absolute inset-0 rounded-full border border-blue-400/30" />
        <div className="absolute inset-12 rounded-full border border-blue-400/25" />
        <div className="absolute inset-24 rounded-full border border-blue-400/20" />
        <div className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(56,189,248,0.35),transparent_25%)] motion-safe:animate-[spin_9s_linear_infinite]" />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-72 w-72 rounded-full bg-blue-600/30 blur-3xl" />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold ${live ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
          <span className="relative flex h-2 w-2">
            {live && <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-emerald-400" : "bg-amber-400"}`} />
          </span>
          {live ? t("En directo · actualización diaria") : t("Actualización pendiente")}
        </span>
        <Link href="/profile/professional-profiles" className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-medium text-blue-100 hover:bg-white/10">
          {t("Perfil")}: {profileName || t("Selecciona un perfil profesional")}
        </Link>
      </div>

      <h1 className="mt-3 text-xl font-semibold tracking-tight sm:text-3xl">{t("Tu radar diario de empleo")}</h1>
      <p className="mt-1 hidden max-w-2xl text-sm leading-6 text-slate-300 sm:block">{t("Ofertas agrupadas por el día en que llegaron a JobPilot. Pulsa una cifra para ver esas ofertas.")}</p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {metrics.map((metric) => (
          <button key={metric.key} type="button" onClick={metric.onClick} disabled={metric.disabled}
            aria-label={`${metric.label}: ${metric.value}. ${metric.hint}`}
            className="group rounded-2xl border border-white/10 bg-white/5 p-3 text-left sm:p-4 backdrop-blur transition hover:border-blue-300/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-blue-300 disabled:cursor-default disabled:opacity-60">
            <div className="text-2xl font-bold tabular-nums sm:text-3xl">{metric.value}</div>
            <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300">{metric.label}</div>
            <div className="mt-2 text-xs font-medium text-blue-300 opacity-80 transition group-hover:opacity-100">{metric.hint} →</div>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
        <button type="button" onClick={onShowToday} disabled={!addedToday} className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-400/20 disabled:opacity-50">
          {t("Nuevas hoy")}: {addedToday} →
        </button>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">{t("Última ingesta:")} {lastRunLabel}</span>
        {origins.map((origin) => (
          <button key={origin.key} type="button" onClick={origin.onClick} disabled={!origin.count}
            aria-label={`${origin.label}: ${origin.count}${origin.today ? ` (+${origin.today} ${t("hoy")})` : ""}`}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium hover:bg-white/10 disabled:opacity-50">
            {origin.label}: <span className="font-semibold tabular-nums text-white">{origin.count}</span>{origin.today ? <span className="text-emerald-300"> (+{origin.today} {t("hoy")})</span> : null}
          </button>
        ))}
      </div>
    </section>
  );
}
