"use client";
import { useI18n } from "@/lib/i18n/provider";


import { useState, useTransition } from "react";

import {
  editProfessionalProfile,
  toggleProfileSelection,
  type ProfileEditorData,
} from "@/app/(dashboard)/profile/professional-profiles/actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Autocomplete } from "@/components/ui/autocomplete";
import { ROLE_OPTIONS, INDUSTRY_OPTIONS } from "@/lib/catalogue/roles";
import type { SelectableEntity } from "@/lib/domain/professional-profile";

interface SelectableRow {
  masterId: string;
  primary: string;
  secondary?: string;
}

function SelectionList({
  profileId,
  entity,
  icon,
  rows,
  selected,
  emptyLinkHref,
  emptyLabel,
}: {
  profileId: string;
  entity: SelectableEntity;
  icon: string;
  rows: SelectableRow[];
  selected: Set<string>;
  emptyLinkHref: string;
  emptyLabel: string;
}) {
  const t = useI18n();
  const [checkedIds, setCheckedIds] = useState(selected);
  const [pending, startTransition] = useTransition();
  const [selectionError, setSelectionError] = useState<string | null>(null);

  function toggle(masterId: string) {
    const next = new Set(checkedIds);
    const willInclude = !next.has(masterId);
    if (willInclude) next.add(masterId);
    else next.delete(masterId);
    setCheckedIds(next);
    startTransition(async () => {
      try {
        const result = await toggleProfileSelection(profileId, entity, masterId, willInclude);
        if (!result.success) throw new Error(result.error);
        setSelectionError(null);
      } catch { setCheckedIds(checkedIds); setSelectionError(t("No se pudo guardar la selección.")); }
    });
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={icon}
        heading={t("Nothing here yet")}
        body={t("Add entries to your Master Career Profile first, then come back to select them into this Professional Profile.")}
        action={
          <a href={emptyLinkHref} className="text-body-sm font-medium text-secondary hover:underline">
            {t("Ir a")} {t(emptyLabel)}
          </a>
        }
      />
    );
  }

  return (
    <div>{selectionError && <p role="alert" className="text-error">{selectionError}</p>}<ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li key={row.masterId}>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-outline-variant p-3 hover:bg-surface-container-low">
            <input
              type="checkbox"
              disabled={pending}
              checked={checkedIds.has(row.masterId)}
              onChange={() => toggle(row.masterId)}
              className="accent-secondary"
            />
            <span>
              <span className="block text-body-md text-on-surface">{row.primary}</span>
              {row.secondary && (
                <span className="block text-body-sm text-on-surface-variant">
                  {row.secondary}
                </span>
              )}
            </span>
          </label>
        </li>
      ))}
    </ul></div>
  );
}

export function ProfessionalProfileEditor({ data }: { data: ProfileEditorData }) {
  const t = useI18n();
  const [name, setName] = useState(data.profile.name);
  const [targetRole, setTargetRole] = useState(data.profile.targetRole ?? "");
  const [targetIndustry, setTargetIndustry] = useState(data.profile.targetIndustry ?? "");
  const [summary, setSummary] = useState(data.profile.summary ?? "");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSaveMeta() {
    setSaving(true);
    setFormError(null);
    try {
    const result = await editProfessionalProfile(data.profile.id, {
      name,
      targetRole: targetRole || undefined,
      targetIndustry: targetIndustry || undefined,
      summary: summary || undefined,
      isDefault: data.profile.isDefault,
    });
    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      return;
    }
    setSavedAt(Date.now());
    } catch {setFormError(t("No se pudo guardar el cambio. Inténtalo de nuevo."));} finally {setSaving(false);}
  }

  return (
    <div className="flex flex-col gap-6">
      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Profile details")}</CardTitle>
        </CardHeader>
        <div className="flex flex-col gap-4">
          <Autocomplete options={ROLE_OPTIONS} label={t("Profile name")} required value={name} onValueChange={setName} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Autocomplete options={ROLE_OPTIONS} label={t("Target role")} value={targetRole} onValueChange={setTargetRole} />
            <Autocomplete
              options={INDUSTRY_OPTIONS}
              label={t("Target industry")}
              value={targetIndustry}
              onValueChange={setTargetIndustry}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="pp-summary" className="text-body-sm font-medium text-on-surface">{t("Summary")}</label>
            <textarea
              id="pp-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="min-h-[80px] resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            />
          </div>
          {formError && (
            <p role="alert" className="text-body-sm text-error">
              {t(formError)}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button variant="primary" loading={saving} onClick={handleSaveMeta}>{t("Save changes")}</Button>
            {savedAt && (
              <span role="status" className="text-body-sm text-on-tertiary-container">{t("Saved")}</span>
            )}
          </div>
        </div>
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Work experience")}</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="work_experiences"
          icon="work"
          emptyLinkHref="/profile/work-experience"
          emptyLabel={t("Work Experience")}
          rows={data.workExperiences.map((w) => ({
            masterId: w.id,
            primary: `${w.title} · ${w.company}`,
            secondary: w.periodLabel ?? `${w.startDate ?? "Fecha no indicada"} – ${w.endDate ?? "Actualidad"}`,
          }))}
          selected={data.selections.work_experiences}
        />
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Skills")}</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="skills"
          icon="psychology"
          emptyLinkHref="/profile/skills"
          emptyLabel={t("Skills")}
          rows={data.skills.map((s) => ({ masterId: s.id, primary: s.displayName, secondary: s.proficiency ?? undefined }))}
          selected={data.selections.skills}
        />
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Education")}</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="education"
          icon="school"
          emptyLinkHref="/profile/education"
          emptyLabel={t("Education")}
          rows={data.education.map((e) => ({
            masterId: e.id,
            primary: e.institution,
            secondary: [e.degree, e.fieldOfStudy].filter(Boolean).join(", ") || undefined,
          }))}
          selected={data.selections.education}
        />
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Certifications")}</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="certifications"
          icon="verified"
          emptyLinkHref="/profile/certifications"
          emptyLabel={t("Certifications")}
          rows={data.certifications.map((c) => ({
            masterId: c.id,
            primary: c.name,
            secondary: c.issuingOrganization ?? undefined,
          }))}
          selected={data.selections.certifications}
        />
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>{t("Languages")}</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="languages"
          icon="translate"
          emptyLinkHref="/profile/languages"
          emptyLabel={t("Languages")}
          rows={data.languages.map((l) => ({
            masterId: l.id,
            primary: l.languageName,
            secondary: l.proficiency,
          }))}
          selected={data.selections.languages}
        />
      </Card>
    </div>
  );
}
