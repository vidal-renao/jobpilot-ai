"use client";
import { useI18n } from "@/lib/i18n/provider";


import { useState } from "react";

import {
  addLanguage,
  editLanguage,
  removeLanguage,
} from "@/app/(dashboard)/profile/languages/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Language } from "@/lib/domain/career-profile/languages";

const PROFICIENCIES = ["A1", "A2", "B1", "B2", "C1", "C2", "native", "passive"] as const;
const proficiencyLabel = (p: string, t: (s: string) => string) => (p === "native" ? t("Native") : p === "passive" ? t("Comprensión pasiva") : p);

interface FormState {
  languageName: string;
  proficiency: string;
}

const EMPTY_FORM: FormState = { languageName: "", proficiency: "B2" };

export function LanguagesSection({ initialEntries }: { initialEntries: Language[] }) {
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

  function openEdit(entry: Language) {
    setEditingId(entry.id);
    setForm({ languageName: entry.languageName, proficiency: entry.proficiency });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit() {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const input = {
      languageName: form.languageName,
      proficiency: form.proficiency as (typeof PROFICIENCIES)[number],
    };

    const result = editingId
      ? await editLanguage(editingId, input)
      : await addLanguage(input);

    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    setEntries((prev) => {
      if (editingId) return prev.map((e) => (e.id === editingId ? result.data : e));
      return [...prev, result.data].sort((a, b) =>
        a.languageName.localeCompare(b.languageName),
      );
    });
    setModalOpen(false);
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    const result = await removeLanguage(id);
    if (result.success) setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="primary" onClick={openAdd} className="self-start">
        <Icon name="add" className="text-[18px]" aria-hidden />{t("Add language")}</Button>

      {entries.length === 0 ? (
        <EmptyState
          icon="translate"
          heading={t("No languages yet")}
          body={t("Add languages so they can be selected into any Professional Profile.")}
          action={
            <Button variant="primary" onClick={openAdd}>{t("Add language")}</Button>
          }
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {entries.map((entry) => (
            <li key={entry.id}>
              <div className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest py-1.5 pl-3 pr-2">
                <span className="text-body-sm text-on-surface">
                  {entry.languageName} · {proficiencyLabel(entry.proficiency, t)}
                </span>
                <button
                  type="button"
                  aria-label={`Edit ${entry.languageName}`}
                  onClick={() => openEdit(entry)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
                >
                  <Icon name="edit" className="text-[14px]" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${entry.languageName}`}
                  onClick={() => setConfirmDeleteId(entry.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
                >
                  <Icon name="close" className="text-[14px]" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit language" : "Add language"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label={t("Language")}
            required
            value={form.languageName}
            onChange={(e) => setForm({ ...form, languageName: e.target.value })}
            errorText={fieldErrors.languageName?.[0]}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="lang-proficiency" className="text-body-sm font-medium text-on-surface">{t("Proficiency")}</label>
            <select
              id="lang-proficiency"
              value={form.proficiency}
              onChange={(e) => setForm({ ...form, proficiency: e.target.value })}
              className="h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-4 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            >
              {PROFICIENCIES.map((p) => (
                <option key={p} value={p}>
                  {proficiencyLabel(p, t)}
                </option>
              ))}
            </select>
          </div>

          {formError && (
            <p role="alert" className="text-body-sm text-error">
              {t(formError)}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("Cancel")}</Button>
            <Button variant="primary" loading={saving} onClick={handleSubmit}>{t("Save")}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title={t("Remove language?")}
      >
        <p className="text-body-md text-on-surface-variant">{t("This removes it from your Master Career Profile and any Professional Profiles referencing it.")}</p>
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
