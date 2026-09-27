"use client";

export interface ProfessionalProfileSelectorProps {
  profiles: { id: string; name: string }[];
  activeProfileId: string;
  onChange?: (profileId: string) => void;
}

/** Native select supports keyboard navigation and long profile names on mobile. */
export function ProfessionalProfileSelector({ profiles, activeProfileId, onChange }: ProfessionalProfileSelectorProps) {
  return <select aria-label="Perfil profesional activo" value={activeProfileId || profiles[0]?.id || ""} onChange={(event) => onChange?.(event.target.value)} className="min-h-10 max-w-[min(17rem,calc(100vw-2rem))] rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700">
    {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
  </select>;
}
