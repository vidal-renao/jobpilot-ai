import type { ApplicationStatus } from "@/lib/design-tokens/theme";

/**
 * Static demo data for the Dashboard shell (Phase 2A). Not persisted, not
 * backed by Supabase — Master Career Profile / Jobs / Applications CRUD is
 * out of scope this phase (docs/ROADMAP.md Phase 2/5). Shaped to match the
 * fields Stitch's Dashboard screen actually renders
 * (docs/STITCH_DESIGN_INVENTORY.md §1, "JobPilot AI Dashboard").
 */

export interface DashboardMetrics {
  applications: number;
  interviews: number;
  averageMatch: number;
  activeProfiles: number;
}

export const DEMO_METRICS: DashboardMetrics = {
  applications: 12,
  interviews: 3,
  averageMatch: 82,
  activeProfiles: 4,
};

export interface ProfileStrength {
  percent: number;
  suggestions: string[];
}

export const DEMO_PROFILE_STRENGTH: ProfileStrength = {
  percent: 87,
  suggestions: [
    "Add a professional certification",
    "List 2 more technical skills",
    "Link your LinkedIn profile",
  ],
};

export interface ProfessionalProfileSummary {
  id: string;
  name: string;
  skillCount: number;
  yearsExperience: number;
  completeness: number;
}

export const DEMO_PROFESSIONAL_PROFILES: ProfessionalProfileSummary[] = [
  { id: "it-specialist", name: "IT Specialist", skillCount: 24, yearsExperience: 12, completeness: 95 },
  { id: "logistics-manager", name: "Logistics Manager", skillCount: 15, yearsExperience: 8, completeness: 70 },
  { id: "production-lead", name: "Production Lead", skillCount: 10, yearsExperience: 5, completeness: 60 },
  { id: "site-supervisor", name: "Site Supervisor", skillCount: 8, yearsExperience: 4, completeness: 55 },
];

export interface JobMatchSummary {
  id: string;
  title: string;
  company: string;
  matchScore: number;
  topSkills: string[];
}

export const DEMO_BEST_MATCHES: JobMatchSummary[] = [
  { id: "match-1", title: "ICT Support Engineer", company: "Swisscom", matchScore: 92, topSkills: ["Networking", "Windows Server", "ITIL"] },
  { id: "match-2", title: "System Administrator", company: "Ruag", matchScore: 88, topSkills: ["Linux", "Active Directory", "Automation"] },
  { id: "match-3", title: "IT Support Specialist", company: "Post CH", matchScore: 85, topSkills: ["Helpdesk", "Hardware", "Customer Support"] },
];

export interface RecentApplicationSummary {
  id: string;
  position: string;
  company: string;
  status: ApplicationStatus;
  matchScore: number;
  appliedOn: string;
}

export const DEMO_RECENT_APPLICATIONS: RecentApplicationSummary[] = [
  { id: "app-1", position: "ICT Support Engineer", company: "Swisscom", status: "in_progress", matchScore: 92, appliedOn: "2026-08-12" },
  { id: "app-2", position: "System Administrator", company: "Ruag", status: "draft", matchScore: 88, appliedOn: "2026-08-15" },
];

export interface AiInsight {
  headline: string;
  detail: string;
}

export const DEMO_AI_INSIGHT: AiInsight = {
  headline: "Your IT profile matches 89% of recently added infrastructure roles.",
  detail:
    "Highlighted skills: network administration, Windows Server, ITIL. Based on your Master Career Profile and recently saved jobs.",
};

export const DEMO_USER = {
  displayName: "Vidal Reñao",
  avatarInitials: "VR",
};
