"use client";

import { useState, type FormEvent } from "react";

import { savePersonalInfo } from "@/app/(dashboard)/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PersonalInfo } from "@/lib/domain/career-profile/personal-info";

export interface PersonalInfoFormProps {
  initialValue: PersonalInfo | null;
}

export function PersonalInfoForm({ initialValue }: PersonalInfoFormProps) {
  const [values, setValues] = useState({
    fullName: initialValue?.fullName ?? "",
    headline: initialValue?.headline ?? "",
    location: initialValue?.location ?? "",
    phone: initialValue?.phone ?? "",
    contactEmail: initialValue?.contactEmail ?? "",
    linkedinUrl: initialValue?.linkedinUrl ?? "",
    portfolioUrl: initialValue?.portfolioUrl ?? "",
    githubUrl: initialValue?.githubUrl ?? "",
    summary: initialValue?.summary ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function set<K extends keyof typeof values>(key: K, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldErrors({});
    const result = await savePersonalInfo(values);
    setSaving(false);
    if (!result.success) {
      setFormError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
      return;
    }
    setSavedAt(Date.now());
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Full name"
          value={values.fullName}
          onChange={(e) => set("fullName", e.target.value)}
          errorText={fieldErrors.fullName?.[0]}
        />
        <Input
          label="Professional headline"
          value={values.headline}
          onChange={(e) => set("headline", e.target.value)}
          errorText={fieldErrors.headline?.[0]}
        />
        <Input
          label="Location"
          value={values.location}
          onChange={(e) => set("location", e.target.value)}
          errorText={fieldErrors.location?.[0]}
        />
        <Input
          label="Phone"
          value={values.phone}
          onChange={(e) => set("phone", e.target.value)}
          errorText={fieldErrors.phone?.[0]}
        />
        <Input
          label="Contact email"
          type="email"
          value={values.contactEmail}
          onChange={(e) => set("contactEmail", e.target.value)}
          errorText={fieldErrors.contactEmail?.[0]}
        />
        <Input
          label="LinkedIn URL"
          value={values.linkedinUrl}
          onChange={(e) => set("linkedinUrl", e.target.value)}
          errorText={fieldErrors.linkedinUrl?.[0]}
        />
        <Input
          label="Portfolio URL"
          value={values.portfolioUrl}
          onChange={(e) => set("portfolioUrl", e.target.value)}
          errorText={fieldErrors.portfolioUrl?.[0]}
        />
        <Input
          label="GitHub URL"
          value={values.githubUrl}
          onChange={(e) => set("githubUrl", e.target.value)}
          errorText={fieldErrors.githubUrl?.[0]}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="summary" className="text-body-sm font-medium text-on-surface">
          Professional summary
        </label>
        <textarea
          id="summary"
          value={values.summary}
          onChange={(e) => set("summary", e.target.value)}
          maxLength={2000}
          rows={5}
          className="min-h-[120px] resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
        />
        {fieldErrors.summary?.[0] && (
          <p className="text-body-sm text-error">{fieldErrors.summary[0]}</p>
        )}
      </div>

      {formError && (
        <p role="alert" className="text-body-sm text-error">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
        {savedAt && (
          <span role="status" className="text-body-sm text-on-tertiary-container">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
