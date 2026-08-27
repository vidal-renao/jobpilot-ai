import type { ReactNode } from "react";

import { ProfileNav } from "@/components/sections/profile-nav";

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <ProfileNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
