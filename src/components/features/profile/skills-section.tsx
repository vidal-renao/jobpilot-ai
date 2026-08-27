"use client";

import { useState } from "react";

import { addSkill, editSkill, removeSkill } from "@/app/(dashboard)/profile/skills/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Skill } from "@/lib/domain/career-profile/skills";

const PROFICIENCIES = ["beginner", "intermediate", "advanced", "expert"] as const;

interface FormState {
  displayName: string;
  category: string;
  proficiency: string;
  yearsExperience: string;
}

const EMPTY_FORM: FormState = {
  displayName: "",
  category: "",
  proficiency: "",
  yearsExperience: "",
};

export function SkillsSection({ initialSkills }: { initialSkills: Skill[] }) {
  const [skills, setSkills] = useState(initialSkills);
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

  function openEdit(skill: Skill) {
    setEditingId(skill.id);
    setForm({
      displayName: skill.displayName,
      category: skill.category ?? "",
      proficiency: skill.proficiency ?? "",
      yearsExperience: skill.yearsExperience?.toString() ?? "",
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
      displayName: form.displayName,
      category: form.category || undefined,
      proficiency: (form.proficiency || undefined) as never,
      yearsExperience: form.yearsExperience ? Number(form.yearsExperience) : undefined,
    };

    const result = editingId ? await editSkill(editingId, input) : await addSkill(input);

    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    setSkills((prev) => {
      if (editingId) return prev.map((s) => (s.id === editingId ? result.data : s));
      return [...prev, result.data].sort((a, b) => a.displayName.localeCompare(b.displayName));
    });
    setModalOpen(false);
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    const result = await removeSkill(id);
    if (result.success) setSkills((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="primary" onClick={openAdd} className="self-start">
        <Icon name="add" className="text-[18px]" aria-hidden />
        Add skill
      </Button>

      {skills.length === 0 ? (
        <EmptyState
          icon="psychology"
          heading="No skills yet"
          body="List your skills so they can be selected into any Professional Profile."
          action={
            <Button variant="primary" onClick={openAdd}>
              Add your first skill
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill.id}>
              <div className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest py-1.5 pl-3 pr-2">
                <span className="text-body-sm text-on-surface">
                  {skill.displayName}
                  {skill.proficiency ? ` · ${skill.proficiency}` : ""}
                </span>
                <button
                  type="button"
                  aria-label={`Edit ${skill.displayName}`}
                  onClick={() => openEdit(skill)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
                >
                  <Icon name="edit" className="text-[14px]" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${skill.displayName}`}
                  onClick={() => setConfirmDeleteId(skill.id)}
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
        title={editingId ? "Edit skill" : "Add skill"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Skill name"
            required
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            errorText={fieldErrors.displayName?.[0]}
          />
          <Input
            label="Category"
            helperText="e.g. technical, soft skill, tool"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="proficiency" className="text-body-sm font-medium text-on-surface">
              Proficiency
            </label>
            <select
              id="proficiency"
              value={form.proficiency}
              onChange={(e) => setForm({ ...form, proficiency: e.target.value })}
              className="h-12 rounded-md border border-outline-variant bg-surface-container-lowest px-4 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
            >
              <option value="">Not specified</option>
              {PROFICIENCIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Years of experience"
            type="number"
            min={0}
            max={60}
            value={form.yearsExperience}
            onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
          />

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
        title="Remove skill?"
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
