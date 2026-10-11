"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n, useLocale } from "@/lib/i18n/provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { connectPortfolio, syncPortfolioNow } from "@/app/(dashboard)/profile/sources/actions";
import { SyncSummary } from "./sync-summary";
import type { SyncReport } from "@/lib/domain/portfolio/plan";

interface Props {
  link: { source_url: string; last_synced_at: string | null; last_checked_at: string | null; last_error: string | null; last_report: SyncReport | null } | null;
  suggestedUrl: string;
}

export function PortfolioConnectionCard({ link, suggestedUrl }: Props) {
  const t = useI18n();
  const locale = useLocale();
  const router = useRouter();
  const [url, setUrl] = useState(link?.source_url ?? suggestedUrl);
  const [error, setError] = useState("");
  const [report, setReport] = useState<SyncReport | null>(link?.last_report ?? null);
  const [pending, start] = useTransition();
  const when = (value: string | null) => value ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : t("Nunca");
  const run = (action: () => ReturnType<typeof syncPortfolioNow>) => start(async () => {
    setError("");
    const result = await action();
    if (!result.success) { setError(result.error); return; }
    if (result.data.status === "synced") setReport(result.data.report);
    router.refresh();
  });
  return (
    <article className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5">
      <div>
        <h2 className="font-semibold">{t("Sincronización automática con tu portfolio")}</h2>
        <p className="mt-1 text-body-sm text-on-surface-variant">{t("Cada vez que actualices el portfolio, la app importa tu experiencia, formación, certificaciones, idiomas, habilidades y perfiles, con sus versiones en alemán e inglés. Lo que edites a mano en la app nunca se sobrescribe.")}</p>
      </div>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); run(() => connectPortfolio(url)); }}>
        <Input aria-label={t("URL del perfil del portfolio")} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://…/api/career-profile" className="min-w-0 flex-1" />
        <Button type="submit" variant="primary" disabled={pending || !url}>{link ? t("Guardar y sincronizar") : t("Conectar portfolio")}</Button>
        {link && <Button type="button" variant="secondary" disabled={pending} onClick={() => run(syncPortfolioNow)}>{pending ? t("Sincronizando…") : t("Sincronizar ahora")}</Button>}
      </form>
      {link && <p className="text-body-sm text-on-surface-variant">{t("Última sincronización:")} {when(link.last_synced_at)} · {t("Última comprobación:")} {when(link.last_checked_at)}</p>}
      {(error || link?.last_error) && <p role="alert" className="text-body-sm text-error">{t(error || link?.last_error || "")}</p>}
      {report && <SyncSummary report={report} />}
    </article>
  );
}
