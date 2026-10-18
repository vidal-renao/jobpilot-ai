import { matchLabel, matchLevel, type MatchLevel } from "@/lib/domain/matching/level";

/** Colour per band: green ≈ full match, orange ≈ half, orange-red below half, red minimal. */
export const LEVEL_STYLES: Record<MatchLevel, { badge: string; accent: string; text: string; dot: string }> = {
  high: { badge: "bg-emerald-500 text-white", accent: "border-l-emerald-500", text: "text-emerald-700", dot: "bg-emerald-500" },
  medium: { badge: "bg-orange-400 text-white", accent: "border-l-orange-400", text: "text-orange-700", dot: "bg-orange-400" },
  low: { badge: "bg-orange-600 text-white", accent: "border-l-orange-600", text: "text-orange-800", dot: "bg-orange-600" },
  minimal: { badge: "bg-red-600 text-white", accent: "border-l-red-600", text: "text-red-700", dot: "bg-red-600" },
  none: { badge: "bg-slate-200 text-slate-600", accent: "border-l-slate-200", text: "text-slate-500", dot: "bg-slate-300" },
};

function Flag({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M5 21V4h1.5v.6C8 4 9.6 3.8 11.2 4.4c1.7.7 3.4.9 5.3.3l1.5-.5v9.6l-1 .3c-2.1.7-4.1.5-6-.3-1.4-.6-2.9-.6-4.5 0V21H5Z" />
    </svg>
  );
}

/**
 * Score badge with a coloured flag; the label is always present for colour-blind users.
 * `unverified`: compatible role but the posting lists too few skills — grey, no percentage.
 */
export function MatchFlag({ score, t, size = "md", unverified = false }: { score: number | null; t: (key: string) => string; size?: "md" | "sm"; unverified?: boolean }) {
  const level = matchLevel(score);
  const style = LEVEL_STYLES[level];
  const label = unverified ? "Por verificar" : matchLabel(level);
  return (
    <div className={`flex shrink-0 flex-col items-center justify-center rounded-2xl text-center ${style.badge} ${size === "md" ? "h-16 w-16" : "h-11 w-11"}`} title={t(label)}>
      {unverified
        ? <span aria-hidden="true" className={`font-bold leading-none ${size === "md" ? "text-xl" : "text-base"}`}>?</span>
        : <Flag className={size === "md" ? "h-4 w-4 opacity-90" : "h-3 w-3 opacity-90"} />}
      <span className={`font-bold leading-none ${unverified ? `mt-1 ${size === "md" ? "text-[10px]" : "sr-only"}` : size === "md" ? "mt-1 text-lg" : "text-sm"}`}>
        {unverified ? t("Por verificar") : score === null ? "—" : `${score}%`}
      </span>
      {!unverified && <span className="sr-only">{t(label)}</span>}
    </div>
  );
}

/** Legend of the four bands plus «Por verificar» (shown once above the list). */
export function MatchLegend({ t }: { t: (key: string) => string }) {
  const items: { level: MatchLevel; range: string }[] = [
    { level: "high", range: "≥ 80 %" }, { level: "medium", range: "50–79 %" }, { level: "low", range: "30–49 %" }, { level: "minimal", range: "< 30 %" },
  ];
  return (
    <ul aria-label={t("Niveles de encaje")} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map(({ level, range }) => (
        <li key={level} className="flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${LEVEL_STYLES[level].dot}`} aria-hidden="true" />
          <span className="font-medium text-slate-700">{t(matchLabel(level))}</span> {range}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-full ${LEVEL_STYLES.none.dot}`} aria-hidden="true" />
        <span className="font-medium text-slate-700">{t("Por verificar")}</span> {t("anuncio sin habilidades suficientes")}
      </li>
    </ul>
  );
}
