"use client";
import { useI18n } from "@/lib/i18n/provider";


import { useState } from "react";

import {
  addWorkExperience,
  editWorkExperience,
  removeWorkExperience,
} from "@/app/(dashboard)/profile/work-experience/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { WorkExperience } from "@/lib/domain/career-profile/work-experience";

const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
  { value: "self_employed", label: "Self-employed" },
] as const;

interface FormState {
  company: string;
  title: string;
  location: string;
  employmentType: string;
  startDate: string;
  periodLabel: string;
  endDate: string;
  currentlyWorkHere: boolean;
  description: string;
  achievementsText: string;
}

const EMPTY_FORM: FormState = {
  company: "",
  title: "",
  location: "",
  employmentType: "",
  startDate: "",
  periodLabel: "",
  endDate: "",
  currentlyWorkHere: false,
  description: "",
  achievementsText: "",
};

function toFormState(entry: WorkExperience): FormState {
  return {
    company: entry.company,
    title: entry.title,
    location: entry.location ?? "",
    employmentType: entry.employmentType ?? "",
    startDate: entry.startDate ?? "",
    periodLabel: entry.periodLabel ?? "",
    endDate: entry.endDate ?? "",
    currentlyWorkHere: !entry.periodLabel && entry.endDate === null,
    description: entry.description ?? "",
    achievementsText: entry.achievements.join("\n"),
  };
}

export function WorkExperienceSection({
  initialEntries,
}: {
  initialEntries: WorkExperience[];
}) {
  const t = useI18n();
  const [entries, setEntries] = useState(initialEntries);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(entry: WorkExperience) {
    setEditingId(entry.id);
    setForm(toFormState(entry));
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit() {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const input = {
      company: form.company,
      title: form.title,
      location: form.location || undefined,
      employmentType: (form.employmentType || undefined) as never,
      startDate: form.startDate || undefined,
      periodLabel: form.periodLabel || undefined,
      endDate: form.currentlyWorkHere ? undefined : form.endDate || undefined,
      currentlyWorkHere: form.currentlyWorkHere,
      description: form.description || undefined,
      achievements: form.achievementsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    };

    const result = editingId
      ? await editWorkExperience(editingId, input)
      : await addWorkExperience(input);

    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    setEntries((prev) => {
      if (editingId) {
        return prev.map((e) => (e.id === editingId ? result.data : e));
      }
      return [result.data, ...prev];
    });
    setModalOpen(false);
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    const result = await removeWorkExperience(id);
    if (result.success) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="primary" onClick={openAdd}>
          <Icon name="add" className="text-[18px]" aria-hidden />{t("Add work experience")}</Button>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon="work"
          heading={t("No work experience yet")}
          body={t("Add your work history so it can be selected into any Professional Profile.")}
          action={
            <Button variant="primary" onClick={openAdd}>{t("Add your first role")}</Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-body-md font-semibold text-on-surface">
                      {entry.title}
                      {entry.fromPortfolio && <span className="ml-2 rounded-full bg-secondary-container px-2 py-0.5 align-middle text-[11px] font-medium text-on-secondary-container">{t("Portfolio")}</span>}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {entry.company}
                      {entry.location ? ` · ${entry.location}` : ""}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {entry.periodLabel ?? `${entry.startDate ?? "Fecha no indicada"} – ${entry.endDate ?? "Actualidad"}`}
                    </p>
                    {entry.description && (
                      <p className="mt-2 whitespace-pre-line text-body-sm text-on-surface">
                        {entry.description}
                      </p>
                    )}
                    {entry.achievements.length > 0 && (
                      <ul className="mt-2 list-disc pl-5 text-body-sm text-on-surface-variant">
                        {entry.achievements.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="icon"
                      aria-label={`Edit ${entry.title}`}
                      onClick={() => openEdit(entry)}
                    >
                      <Icon name="edit" className="text-[18px]" aria-hidden />
                    </Button>
                    <Button
                      variant="icon"
                      aria-label={`Delete ${entry.title}`}
                      onClick={() => setConfirmDeleteId(entry.id)}
                    >
                      <Icon name="delete" className="text-[18px]" aria-hidden />
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit work experience" : "Add work experience"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label={t("Job title")}
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            errorText={fieldErrors.title?.[0]}
          />
          <Input
            label={t("Company")}
            required
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            errorText={fieldErrors.company?.[0]}
          />
          <Input
            label={t("Location")}
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="employmentType" className="text-body-sm font-medium text-on-surface">{t("Employment type")}</label>
            <select
              id="employmentType"
              value={form.employmentType}
              onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
              className="h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-4 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            >
              <option value="">{t("Not specified")}</option>
              {EMPLOYMENT_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.label)}
                </option>
              ))}
            </select>
          </div>
          <Input label={t("Período conocido (si no conoces las fechas exactas)")} placeholder={t("Ej.: 2021 – julio de 2023")} value={form.periodLabel} onChange={(e) => setForm({ ...form, periodLabel: e.target.value })} errorText={fieldErrors.periodLabel?.[0]} />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={t("Start date")}
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              errorText={fieldErrors.startDate?.[0]}
            />
            <Input
              label={t("End date")}
              type="date"
              disabled={form.currentlyWorkHere}
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              errorText={fieldErrors.endDate?.[0]}
            />
          </div>
          <label className="flex items-center gap-2 text-body-sm text-on-surface">
            <input
              type="checkbox"
              checked={form.currentlyWorkHere}
              onChange={(e) =>
                setForm({ ...form, currentlyWorkHere: e.target.checked, endDate: "" })
              }
              className="accent-secondary"
            />{t("I currently work here")}</label>
          <div className="flex flex-col gap-1">
            <label htmlFor="description" className="text-body-sm font-medium text-on-surface">{t("Description")}</label>
            <textarea
              id="description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="min-h-[80px] resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="achievements" className="text-body-sm font-medium text-on-surface">{t("Key achievements (one per line)")}</label>
            <textarea
              id="achievements"
              rows={3}
              value={form.achievementsText}
              onChange={(e) => setForm({ ...form, achievementsText: e.target.value })}
              className="min-h-[80px] resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            />
          </div>

          {formError && (
            <p role="alert" className="text-body-sm text-error">
              {t(formError)}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("Cancel")}</Button>
            <Button variant="primary" loading={saving} onClick={handleSubmit}>{t("Save changes")}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title={t("Remove work experience?")}
      >
        <p className="text-body-md text-on-surface-variant">{t("This removes it from your Master Career Profile and any Professional Profiles referencing it. This can be recovered by support if needed.")}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDeleteId(null)}>{t("Cancel")}</Button>
          <Button
            variant="destructive"
            onClick={() => confirmDeleteId && handleDelete(confirmDeleteId)}
          >{t("Remove")}</Button>
        </div>
      </Modal>
    </div>
  );
}
