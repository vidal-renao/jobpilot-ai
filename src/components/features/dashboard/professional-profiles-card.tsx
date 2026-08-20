import Link from "next/link";

import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import type { ProfessionalProfileSummary } from "@/lib/demo-data/dashboard";

export function ProfessionalProfilesCard({
  profiles,
}: {
  profiles: ProfessionalProfileSummary[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Professional Profiles</CardTitle>
        <Link
          href="/profile"
          className="inline-flex items-center gap-1 text-body-sm font-medium text-secondary hover:underline"
        >
          <Icon name="add" className="text-[18px]" aria-hidden />
          New profile
        </Link>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {profiles.map((profile) => (
          <li
            key={profile.id}
            className="flex items-center justify-between gap-3 rounded-md border border-outline-variant p-3"
          >
            <div className="flex flex-col">
              <span className="text-body-md font-medium text-on-surface">
                {profile.name}
              </span>
              <span className="text-body-sm text-on-surface-variant">
                {profile.skillCount} skills · {profile.yearsExperience} yrs
              </span>
            </div>
            <span className="text-mono-data text-on-surface-variant">
              {profile.completeness}%
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
