"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { saveCommitment } from "@/app/(dashboard)/profile/actions";
import { Button } from "@/components/ui/button";
import type { WorkCommitment } from "@/lib/domain/career-profile/commitment";

type Flag = Exclude<keyof WorkCommitment, "dailyLanguageId">;
const FLAGS: { key: Flag; label: string; hint: string }[] = [
  { key: "seeksPermanent", label: "Busco un puesto fijo", hint: "Si trabajas como autónomo, la carta explica que buscas una Festanstellung." },
  { key: "openToOnCall", label: "Disponible para guardias (Pikett)", hint: "Se destaca primero cuando el anuncio menciona guardias." },
  { key: "openToTravel", label: "Disponible para viajar", hint: "Se destaca primero cuando el anuncio menciona viajes o servicio externo." },
  { key: "flexibleHours", label: "Flexibilidad horaria", hint: "Turnos, fines de semana u horario flexible." },
  { key: "openToRelocation", label: "Dispuesto a mudarme", hint: "La carta dice que te mudarías por el puesto adecuado." },
];

/**
 * How the user wants to work, stated by the user. The deterministic cover letter only mentions
 * what is ticked here; nothing is inferred.
 */
export function CommitmentForm({ initialValue, languages }: { initialValue: WorkCommitment; languages: { id: string; name: string; level: string }[] }) {
  const t = useI18n();
  const [value, setValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setSaving(true); setSaved(false); setError("");
    const result = await saveCommitment(value);
    setSaving(false);
    if (!result.success) { setError(result.error); return; }
    setValue(result.data); setSaved(true);
  };
  return (
    <section aria-labelledby="commitment-title" className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5">
      <div>
        <h2 id="commitment-title" className="text-title-md font-semibold text-on-surface">{t("Disponibilidad y compromiso")}</h2>
        <p className="mt-1 text-body-sm text-on-surface-variant">{t("Las cartas solo mencionan lo que marques aquí. Con el portfolio vinculado, estos datos se toman de él en cada sincronización.")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {FLAGS.map(({ key, label, hint }) => (
          <label key={key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-outline-variant p-3 hover:bg-surface-container-low">
            <input type="checkbox" checked={value[key]} onChange={(e) => { setValue((v) => ({ ...v, [key]: e.target.checked })); setSaved(false); }} className="mt-0.5 h-5 w-5 accent-blue-600" />
            <span><span className="block text-body-md font-medium text-on-surface">{t(label)}</span><span className="block text-body-sm text-on-surface-variant">{t(hint)}</span></span>
          </label>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-body-sm font-medium text-on-surface">
        {t("Idioma que usas a diario y sigues mejorando")}
        <select value={value.dailyLanguageId ?? ""} onChange={(e) => { setValue((v) => ({ ...v, dailyLanguageId: e.target.value || null })); setSaved(false); }} className="h-11 rounded-md border border-outline-variant bg-surface-container-lowest px-3 text-body-md">
          <option value="">{t("Ninguno")}</option>
          {languages.map((language) => <option key={language.id} value={language.id}>{language.name} ({language.level})</option>)}
        </select>
        <span className="font-normal text-on-surface-variant">{t("La carta añade que lo usas a diario, te comunicas bien y sigues formándote.")}</span>
      </label>
      {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
      <div className="flex items-center gap-3">
        <Button type="button" onClick={submit} loading={saving}>{t("Guardar disponibilidad")}</Button>
        {saved && <span role="status" className="text-body-sm text-on-tertiary-container">{t("Saved")}</span>}
      </div>
    </section>
  );
}
