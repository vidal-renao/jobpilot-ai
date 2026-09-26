"use client";

import { useState } from "react";

import {
  addEducation,
  editEducation,
  removeEducation,
} from "@/app/(dashboard)/profile/education/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Education } from "@/lib/domain/career-profile/education";

interface FormState {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
}

const EMPTY_FORM: FormState = {
  institution: "",
  degree: "",
  fieldOfStudy: "",
  startDate: "",
  endDate: "",
  description: "",
};

export function EducationSection({ initialEntries }: { initialEntries: Education[] }) {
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

  function openEdit(entry: Education) {
    setEditingId(entry.id);
    setForm({
      institution: entry.institution,
      degree: entry.degree ?? "",
      fieldOfStudy: entry.fieldOfStudy ?? "",
      startDate: entry.startDate ?? "",
      endDate: entry.endDate ?? "",
      description: entry.description ?? "",
    });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit() {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const input = {
      institution: form.institution,
      degree: form.degree || undefined,
      fieldOfStudy: form.fieldOfStudy || undefined,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      description: form.description || undefined,
    };

    const result = editingId
      ? await editEducation(editingId, input)
      : await addEducation(input);

    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    setEntries((prev) =>
      editingId
        ? prev.map((e) => (e.id === editingId ? result.data : e))
        : [result.data, ...prev],
    );
    setModalOpen(false);
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    const result = await removeEducation(id);
    if (result.success) setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="primary" onClick={openAdd} className="self-start">
        <Icon name="add" className="text-[18px]" aria-hidden />
        Add education
      </Button>

      {entries.length === 0 ? (
        <EmptyState
          icon="school"
          heading="No education yet"
          body="Add your education history so it can be selected into any Professional Profile."
          action={
            <Button variant="primary" onClick={openAdd}>
              Add education
            </Button>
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
                      {entry.institution || "Centro no indicado"}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {[entry.degree, entry.fieldOfStudy].filter(Boolean).join(", ")}
                    </p>
                    {entry.description && <p className="mt-2 whitespace-pre-line text-body-sm text-on-surface-variant">{entry.description}</p>}
                    {(entry.startDate || entry.endDate) && (
                      <p className="text-body-sm text-on-surface-variant">
                        {entry.startDate ?? "—"} – {entry.endDate ?? "Fecha no indicada"}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="icon"
                      aria-label={`Edit ${entry.institution || "Centro no indicado"}`}
                      onClick={() => openEdit(entry)}
                    >
                      <Icon name="edit" className="text-[18px]" aria-hidden />
                    </Button>
                    <Button
                      variant="icon"
                      aria-label={`Delete ${entry.institution || "Centro no indicado"}`}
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
        title={editingId ? "Edit education" : "Add education"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Institution (si se conoce)"
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
            errorText={fieldErrors.institution?.[0]}
          />
          <Input
            label="Degree"
            value={form.degree}
            onChange={(e) => setForm({ ...form, degree: e.target.value })}
          />
          <Input
            label="Field of study"
            value={form.fieldOfStudy}
            onChange={(e) => setForm({ ...form, fieldOfStudy: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
            <Input
              label="End date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              errorText={fieldErrors.endDate?.[0]}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="edu-description" className="text-body-sm font-medium text-on-surface">
              Description
            </label>
            <textarea
              id="edu-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="min-h-[80px] resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            />
          </div>

          {formError && (
            <p role="alert" className="text-body-sm text-error">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleSubmit}>
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Remove education entry?"
      >
        <p className="text-body-md text-on-surface-variant">
          This removes it from your Master Career Profile and any Professional
          Profiles referencing it.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDeleteId(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => confirmDeleteId && handleDelete(confirmDeleteId)}
          >
            Remove
          </Button>
        </div>
      </Modal>
    </div>
  );
}
