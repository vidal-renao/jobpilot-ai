import { AiInsightCard } from "@/components/features/dashboard/ai-insight-card";
import { BestMatchesCard } from "@/components/features/dashboard/best-matches-card";
import { GreetingHeader } from "@/components/features/dashboard/greeting-header";
import { MetricsRow } from "@/components/features/dashboard/metrics-row";
import { ProfessionalProfilesCard } from "@/components/features/dashboard/professional-profiles-card";
import { ProfileStrengthCard } from "@/components/features/dashboard/profile-strength-card";
import { RecentApplicationsCard } from "@/components/features/dashboard/recent-applications-card";
import {
  DEMO_AI_INSIGHT,
  DEMO_BEST_MATCHES,
  DEMO_METRICS,
  DEMO_PROFESSIONAL_PROFILES,
  DEMO_PROFILE_STRENGTH,
  DEMO_RECENT_APPLICATIONS,
  DEMO_USER,
} from "@/lib/demo-data/dashboard";

/**
 * Dashboard — the only Stitch screen implemented in Phase 2A
 * ("JobPilot AI Dashboard", docs/STITCH_DESIGN_INVENTORY.md §1). All data
 * below is static demo data; no Supabase domain CRUD exists yet
 * (docs/ROADMAP.md Phase 2/5).
 */
export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <GreetingHeader displayName={DEMO_USER.displayName} />

      <AiInsightCard insight={DEMO_AI_INSIGHT} />

      <MetricsRow metrics={DEMO_METRICS} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileStrengthCard strength={DEMO_PROFILE_STRENGTH} />
        <ProfessionalProfilesCard profiles={DEMO_PROFESSIONAL_PROFILES} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BestMatchesCard matches={DEMO_BEST_MATCHES} />
        <RecentApplicationsCard applications={DEMO_RECENT_APPLICATIONS} />
      </div>
    </div>
  );
}
