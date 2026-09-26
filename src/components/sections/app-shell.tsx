import type { ReactNode } from "react";

import { AppSidebar } from "@/components/sections/app-sidebar";
import { AppTopBar, type AppTopBarProps } from "@/components/sections/app-topbar";
import { BottomTabBar } from "@/components/sections/bottom-tab-bar";

export interface AppShellProps extends AppTopBarProps {
  children: ReactNode;
}

/** Layout supplies verified session and owned profiles. */
export function AppShell({ children, ...topBar }: AppShellProps) {
  return (
    <div className="min-h-full">
      <AppSidebar />
      <div className="flex min-h-full flex-col lg:pl-[280px]">
        <AppTopBar {...topBar} />
        <main className="flex-1 px-4 pb-20 pt-6 lg:px-6 lg:pb-6">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
      <BottomTabBar />
    </div>
  );
}
