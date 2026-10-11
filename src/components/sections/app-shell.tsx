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
        <main id="main-content" tabIndex={-1} className="flex-1 px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-10 lg:px-10 lg:pt-10">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
        <footer className="border-t border-slate-200 px-4 pb-24 pt-6 text-center text-xs text-slate-500 md:pb-6"><a href="https://vidal-pro-portfolio.vercel.app" target="_blank" rel="noreferrer" className="hover:text-blue-700">© {new Date().getFullYear()} Vidal Reñao · Basel, Switzerland</a></footer>
      </div>
      <BottomTabBar />
    </div>
  );
}
