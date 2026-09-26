"use client";

import { useState, useTransition } from "react";

import {
  editProfessionalProfile,
  toggleProfileSelection,
  type ProfileEditorData,
} from "@/app/(dashboard)/profile/professional-profiles/actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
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
  const [checkedIds, setCheckedIds] = useState(selected);
  const [, startTransition] = useTransition();

  function toggle(masterId: string) {
    const next = new Set(checkedIds);
    const willInclude = !next.has(masterId);
    if (willInclude) next.add(masterId);
    else next.delete(masterId);
    setCheckedIds(next);
    startTransition(() => {
      toggleProfileSelection(profileId, entity, masterId, willInclude);
    });
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={icon}
        heading="Nothing here yet"
        body="Add entries to your Master Career Profile first, then come back to select them into this Professional Profile."
        action={
          <a href={emptyLinkHref} className="text-body-sm font-medium text-secondary hover:underline">
            Go to {emptyLabel}
          </a>
        }
      />
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li key={row.masterId}>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-outline-variant p-3 hover:bg-surface-container-low">
            <input
              type="checkbox"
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
    </ul>
  );
}

export function ProfessionalProfileEditor({ data }: { data: ProfileEditorData }) {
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
  }

  return (
    <div className="flex flex-col gap-6">
      <Card size="large">
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
        </CardHeader>
        <div className="flex flex-col gap-4">
          <Input label="Profile name" required value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Target role" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
            <Input
              label="Target industry"
              value={targetIndustry}
              onChange={(e) => setTargetIndustry(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="pp-summary" className="text-body-sm font-medium text-on-surface">
              Summary
            </label>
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
              {formError}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button variant="primary" loading={saving} onClick={handleSaveMeta}>
              Save changes
            </Button>
            {savedAt && (
              <span role="status" className="text-body-sm text-on-tertiary-container">
                Saved
              </span>
            )}
          </div>
        </div>
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>Work experience</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="work_experiences"
          icon="work"
          emptyLinkHref="/profile/work-experience"
          emptyLabel="Work Experience"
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
          <CardTitle>Skills</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="skills"
          icon="psychology"
          emptyLinkHref="/profile/skills"
          emptyLabel="Skills"
          rows={data.skills.map((s) => ({ masterId: s.id, primary: s.displayName, secondary: s.proficiency ?? undefined }))}
          selected={data.selections.skills}
        />
      </Card>

      <Card size="large">
        <CardHeader>
          <CardTitle>Education</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="education"
          icon="school"
          emptyLinkHref="/profile/education"
          emptyLabel="Education"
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
          <CardTitle>Certifications</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="certifications"
          icon="verified"
          emptyLinkHref="/profile/certifications"
          emptyLabel="Certifications"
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
          <CardTitle>Languages</CardTitle>
        </CardHeader>
        <SelectionList
          profileId={data.profile.id}
          entity="languages"
          icon="translate"
          emptyLinkHref="/profile/languages"
          emptyLabel="Languages"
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
