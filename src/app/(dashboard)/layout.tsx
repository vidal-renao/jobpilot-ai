import type { ReactNode } from "react";

import { AppShell } from "@/components/sections/app-shell";

// Keep server-rendered dashboard work close to the Supabase project in Zurich
// (eu-central-2). This avoids a transatlantic Vercel -> Supabase round trip on
// every authenticated navigation.
export const preferredRegion = "fra1";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
