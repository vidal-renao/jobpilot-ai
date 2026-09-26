"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/icon";

import { cn } from "@/lib/utils/cn";

export interface ProfessionalProfileSelectorProps {
  profiles: { id: string; name: string }[];
  activeProfileId: string;
  onChange?: (profileId: string) => void;
}

/** Select an owned professional profile. */
export function ProfessionalProfileSelector({
  profiles,
  activeProfileId,
  onChange,
}: ProfessionalProfileSelectorProps) {
  const [open, setOpen] = useState(false);
  const active = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-body-sm font-medium text-on-surface hover:bg-surface-container-low"
      >
        {active?.name ?? "Select profile"}
        <Icon name="expand_more" className="text-[18px]" aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Active Professional Profile"
          className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-outline-variant bg-surface-container-lowest py-1 shadow-[0_4px_6px_-1px_rgb(0_0_0_/_0.05),0_2px_4px_-2px_rgb(0_0_0_/_0.05)]"
        >
          {profiles.map((profile) => (
            <li key={profile.id}>
              <button
                type="button"
                role="option"
                aria-selected={profile.id === activeProfileId}
                onClick={() => {
                  onChange?.(profile.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between px-3 py-2 text-left text-body-sm hover:bg-surface-container-high",
                  profile.id === activeProfileId &&
                    "bg-secondary-container text-on-secondary-container",
                )}
              >
                {profile.name}
                {profile.id === activeProfileId && (
                  <Icon name="check" className="text-[16px]" aria-hidden />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
