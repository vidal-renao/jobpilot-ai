"use client";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { useState } from "react";

import {
  addProfessionalProfile,
  removeProfessionalProfile,
} from "@/app/(dashboard)/profile/professional-profiles/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Autocomplete } from "@/components/ui/autocomplete";
import { ROLE_OPTIONS, INDUSTRY_OPTIONS } from "@/lib/catalogue/roles";
import { Modal } from "@/components/ui/modal";
import type { ProfessionalProfile } from "@/lib/domain/professional-profile";

interface FormState {
  name: string;
  targetRole: string;
  targetIndustry: string;
  isDefault: boolean;
}

const EMPTY_FORM: FormState = {
  name: "",
  targetRole: "",
  targetIndustry: "",
  isDefault: false,
};

export function ProfessionalProfilesSection({
  initialProfiles,
  roleSuggestions = [],
  activeProfileId,
}: {
  initialProfiles: ProfessionalProfile[];
  roleSuggestions?: string[];
  activeProfileId: string;
}) {
  const t = useI18n();
  const [profiles, setProfiles] = useState(initialProfiles);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openCreate() {
    setForm({ ...EMPTY_FORM, isDefault: profiles.length === 0 });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit() {
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    try {
    const result = await addProfessionalProfile({
      name: form.name,
      targetRole: form.targetRole || undefined,
      targetIndustry: form.targetIndustry || undefined,
      summary: undefined,
      isDefault: form.isDefault,
    });

    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }

    setProfiles((prev) => {
      const next = result.data.isDefault
        ? prev.map((p) => ({ ...p, isDefault: false }))
        : prev;
      return [...next, result.data];
    });
    setModalOpen(false);
    } catch { setFormError(t("No se pudo guardar el cambio. Inténtalo de nuevo.")); } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    try { const result = await removeProfessionalProfile(id);
    if (result.success) setProfiles((prev) => prev.filter((p) => p.id !== id));
    else setFormError(result.error); } catch {setFormError(t("No se pudo guardar el cambio. Inténtalo de nuevo."));}
  }

  return (
    <div className="flex flex-col gap-4">
      {formError && !modalOpen && <p role="alert" className="text-error">{t(formError)}</p>}
      <Button variant="primary" onClick={openCreate} className="self-start">
        <Icon name="add" className="text-[18px]" aria-hidden />{t("New profile")}</Button>

      {profiles.length === 0 ? (
        <EmptyState
          icon="badge"
          heading={t("No Professional Profiles yet")}
          body={t("A Professional Profile is a tailored view of your Master Career Profile — pick which experience, skills, education, certifications, and languages to feature for a specific role or industry.")}
          action={
            <Button variant="primary" onClick={openCreate}>
              {t("Create your first profile")}
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <Card interactive>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-body-md font-semibold text-on-surface">
                      {profile.name}
                    </p>
                    {profile.targetRole && (
                      <p className="text-body-sm text-on-surface-variant">
                        {profile.targetRole}
                      </p>
                    )}
                  </div>
                  {profile.id === activeProfileId && (
                    <span className="rounded-full bg-secondary-container px-2 py-0.5 text-label-caps text-on-secondary-container">{t("Active")}</span>
                  )}
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Link href={`/profile/professional-profiles/${profile.id}`}>
                    <Button variant="secondary">
                      <Icon name="edit" className="text-[16px]" aria-hidden />{t("Edit")}</Button>
                  </Link>
                  <Button
                    variant="ghost"
                    onClick={() => setConfirmDeleteId(profile.id)}
                    aria-label={`Delete ${profile.name}`}
                  >
                    <Icon name="delete" className="text-[16px]" aria-hidden />
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t("New Professional Profile")}>
        <div className="flex flex-col gap-4">
          <Autocomplete
            options={[...ROLE_OPTIONS,...profiles.map(p=>p.name)]}
            label={t("Profile name")}
            required
            helperText={t("e.g. \"Backend Engineer — DACH\"")}
            value={form.name}
            onValueChange={(value) => setForm({ ...form, name: value, targetRole: form.targetRole || (ROLE_OPTIONS.includes(value) ? value : "") })}
            errorText={fieldErrors.name?.[0]}
          />
          <Autocomplete
            options={[...ROLE_OPTIONS,...roleSuggestions]}
            label={t("Target role")}
            value={form.targetRole}
            onValueChange={(value) => setForm({ ...form, targetRole: value })}
          />
          <Autocomplete
            options={INDUSTRY_OPTIONS}
            label={t("Target industry")}
            value={form.targetIndustry}
            onValueChange={(value) => setForm({ ...form, targetIndustry: value })}
          />
          <label className="flex items-center gap-2 text-body-sm text-on-surface">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              className="accent-secondary"
            />{t("Make this my active profile")}</label>

          {formError && (
            <p role="alert" className="text-body-sm text-error">
              {t(formError)}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>{t("Cancel")}</Button>
            <Button variant="primary" loading={saving} onClick={handleSubmit}>{t("Create")}</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title={t("Remove Professional Profile?")}
      >
        <p className="text-body-md text-on-surface-variant">{t("This removes the profile and its selections — your Master Career Profile data (work experience, skills, etc.) is not affected.")}</p>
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
