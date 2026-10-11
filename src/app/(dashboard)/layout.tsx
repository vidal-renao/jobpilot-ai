import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/sections/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getActiveProfile } from "@/lib/domain/professional-profile/active";
import { PortfolioAutoSync } from "@/components/features/portfolio/portfolio-auto-sync";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const { profiles, active } = await getActiveProfile();
  const initials = (user.email?.slice(0, 2) ?? "JP").toUpperCase();
  return <AppShell profiles={profiles} activeProfileId={active?.id ?? ""} initials={initials} email={user.email ?? "Mi cuenta"}><PortfolioAutoSync />{children}</AppShell>;
}
