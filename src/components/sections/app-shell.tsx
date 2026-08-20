import type { ReactNode } from "react";

import { AppSidebar } from "@/components/sections/app-sidebar";
import { AppTopBar } from "@/components/sections/app-topbar";
import { BottomTabBar } from "@/components/sections/bottom-tab-bar";

export interface AppShellProps {
  children: ReactNode;
}

/**
 * Authenticated app shell — sidebar (desktop, `lg:` and above) or bottom tab
 * bar (mobile, below `lg:`), plus the shared top bar. Single structural
 * breakpoint per DESIGN_NORMALIZATION_PLAN.md §14. Does not itself check
 * auth state — Phase 2A ships the shell only; wiring a real auth guard is
 * deferred until login/signup UI exists (none in Stitch to build against).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-full">
      <AppSidebar />
      <div className="flex min-h-full flex-col lg:pl-[280px]">
        <AppTopBar />
        <main className="flex-1 px-4 pb-20 pt-6 lg:px-6 lg:pb-6">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
      <BottomTabBar />
    </div>
  );
}
