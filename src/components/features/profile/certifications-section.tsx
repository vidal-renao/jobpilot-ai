"use client";

import { useState } from "react";

import {
  addCertification,
  editCertification,
  removeCertification,
} from "@/app/(dashboard)/profile/certifications/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { Certification } from "@/lib/domain/career-profile/certifications";

interface FormState {
  name: string;
  issuingOrganization: string;
  issueDate: string;
  issueDateLabel: string;
  expiryDate: string;
  credentialId: string;
  credentialUrl: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  issuingOrganization: "",
  issueDate: "",
  issueDateLabel: "",
  expiryDate: "",
  credentialId: "",
  credentialUrl: "",
};

export function CertificationsSection({
  initialEntries,
}: {
  initialEntries: Certification[];
}) {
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

  function openEdit(entry: Certification) {
    setEditingId(entry.id);
    setForm({
      name: entry.name,
      issuingOrganization: entry.issuingOrganization ?? "",
      issueDate: entry.issueDate ?? "",
      issueDateLabel: entry.issueDateLabel ?? "",
      expiryDate: entry.expiryDate ?? "",
      credentialId: entry.credentialId ?? "",
      credentialUrl: entry.credentialUrl ?? "",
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
      name: form.name,
      issuingOrganization: form.issuingOrganization || undefined,
      issueDate: form.issueDate || undefined,
      issueDateLabel: form.issueDateLabel || undefined,
      expiryDate: form.expiryDate || undefined,
      credentialId: form.credentialId || undefined,
      credentialUrl: form.credentialUrl || undefined,
    };

    const result = editingId
      ? await editCertification(editingId, input)
      : await addCertification(input);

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
    const result = await removeCertification(id);
    if (result.success) setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="primary" onClick={openAdd} className="self-start">
        <Icon name="add" className="text-[18px]" aria-hidden />
        Add certification
      </Button>

      {entries.length === 0 ? (
        <EmptyState
          icon="verified"
          heading="No certifications yet"
          body="Add certifications so they can be selected into any Professional Profile."
          action={
            <Button variant="primary" onClick={openAdd}>
              Add certification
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
                    <p className="text-body-md font-semibold text-on-surface">{entry.name}</p>
                    <p className="text-body-sm text-on-surface-variant">
                      {entry.issuingOrganization}
                    </p>
                    {(entry.issueDate || entry.issueDateLabel || entry.expiryDate) && (
                      <p className="text-body-sm text-on-surface-variant">
                        Issued {entry.issueDate ?? entry.issueDateLabel ?? "—"}
                        {entry.expiryDate ? ` · Expires ${entry.expiryDate}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="icon"
                      aria-label={`Edit ${entry.name}`}
                      onClick={() => openEdit(entry)}
                    >
                      <Icon name="edit" className="text-[18px]" aria-hidden />
                    </Button>
                    <Button
                      variant="icon"
                      aria-label={`Delete ${entry.name}`}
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
        title={editingId ? "Edit certification" : "Add certification"}
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Certification name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            errorText={fieldErrors.name?.[0]}
          />
          <Input
            label="Issuing organization"
            value={form.issuingOrganization}
            onChange={(e) => setForm({ ...form, issuingOrganization: e.target.value })}
          />
          <Input label="Año o período de expedición conocido" value={form.issueDateLabel} onChange={(e) => setForm({ ...form, issueDateLabel: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Issue date"
              type="date"
              value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
            />
            <Input
              label="Expiry date"
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              errorText={fieldErrors.expiryDate?.[0]}
            />
          </div>
          <Input
            label="Credential ID"
            value={form.credentialId}
            onChange={(e) => setForm({ ...form, credentialId: e.target.value })}
          />
          <Input
            label="Credential URL"
            value={form.credentialUrl}
            onChange={(e) => setForm({ ...form, credentialUrl: e.target.value })}
            errorText={fieldErrors.credentialUrl?.[0]}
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
        title="Remove certification?"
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
