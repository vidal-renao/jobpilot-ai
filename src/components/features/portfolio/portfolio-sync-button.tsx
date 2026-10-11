"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { syncPortfolioNow } from "@/app/(dashboard)/profile/sources/actions";
import { SyncSummary } from "./sync-summary";
import type { SyncOutcome } from "@/lib/domain/portfolio/sync";

/** Section-level "sync from portfolio" next to the manual "add" button. */
export function PortfolioSyncButton() {
  const t = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [outcome, setOutcome] = useState<SyncOutcome | null>(null);
  const [error, setError] = useState("");
  const run = () => start(async () => {
    setError("");
    const result = await syncPortfolioNow();
    if (!result.success) { setError(result.error); return; }
    setOutcome(result.data);
    if (result.data.status === "synced") router.refresh();
  });
  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="secondary" onClick={run} disabled={pending} aria-busy={pending}>
        <Icon name="sync" className={`text-[18px] ${pending ? "animate-spin" : ""}`} aria-hidden />
        {pending ? t("Sincronizando…") : t("Sincronizar con portfolio")}
      </Button>
      {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
      {outcome?.status === "not_configured" && (
        <p className="text-body-sm text-on-surface-variant">{t("Conecta tu portfolio en")} <Link className="underline" href="/profile/sources">{t("Fuentes del perfil")}</Link>.</p>
      )}
      {outcome?.status === "unchanged" && <p className="text-body-sm text-on-surface-variant">{t("El portfolio no ha cambiado desde la última sincronización.")}</p>}
      {outcome?.status === "synced" && <SyncSummary report={outcome.report} />}
    </div>
  );
}
