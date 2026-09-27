
import { getTranslator } from "@/lib/i18n/server";
export default async function DashboardLoading() {
  const t = await getTranslator();
  return (
    <div className="animate-pulse space-y-6" aria-label={t("Cargando JobPilot")}>
      <div className="h-44 rounded-3xl bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-24 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]">
        <div className="h-80 rounded-3xl bg-slate-200" />
        <div className="h-80 rounded-3xl bg-slate-200" />
      </div>
    </div>
  );
}
