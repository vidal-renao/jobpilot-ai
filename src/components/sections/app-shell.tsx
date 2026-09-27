import type { ReactNode } from "react";

import { AppTopBar, type AppTopBarProps } from "@/components/sections/app-topbar";
import { BottomTabBar } from "@/components/sections/bottom-tab-bar";

export interface AppShellProps extends AppTopBarProps {
  children: ReactNode;
}

/** Layout supplies verified session and owned profiles. */
export function AppShell({ children, ...topBar }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#f3f5f7]">
      <div className="flex min-h-screen flex-col">
        <AppTopBar {...topBar} />
        <main id="main-content" tabIndex={-1} className="flex-1 px-4 pb-24 pt-7 sm:px-6 lg:px-10 lg:pb-10 lg:pt-10">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
      <BottomTabBar />
    </div>
  );
}
