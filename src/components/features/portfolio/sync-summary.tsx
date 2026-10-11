"use client";
import { useI18n } from "@/lib/i18n/provider";
import type { SyncReport } from "@/lib/domain/portfolio/plan";

export function SyncSummary({ report }: { report: SyncReport }) {
  const t = useI18n();
  return (
    <div className="flex flex-col gap-2 text-body-sm text-on-surface-variant">
      <p>
        {t("Añadidos")}: {report.added} · {t("Actualizados")}: {report.updated} · {t("Sin cambios")}: {report.unchanged} · {t("Habilidades nuevas")}: {report.skillsAdded} · {t("Traducciones")}: {report.translations}
      </p>
      {report.conflicts.length > 0 && (
        <div>
          <p className="font-medium text-on-surface">{t("Editado por ti en la app — no se ha sobrescrito:")}</p>
          <ul className="list-disc pl-5">{report.conflicts.map((c) => <li key={`${c.kind}:${c.label}`}>{t(c.kind)}: {c.label}</li>)}</ul>
        </div>
      )}
      {report.removed.length > 0 && (
        <div>
          <p className="font-medium text-on-surface">{t("Ya no está en el portfolio — revisa si quieres eliminarlo:")}</p>
          <ul className="list-disc pl-5">{report.removed.map((c) => <li key={`${c.kind}:${c.label}`}>{t(c.kind)}: {c.label}</li>)}</ul>
        </div>
      )}
      {report.dismissed > 0 && <p>{t("Elementos que eliminaste en la app y no se vuelven a añadir:")} {report.dismissed}</p>}
      {report.unmappedVariants.length > 0 && <p>{t("Variantes del portfolio sin perfil profesional asociado:")} {report.unmappedVariants.join(", ")}</p>}
    </div>
  );
}
