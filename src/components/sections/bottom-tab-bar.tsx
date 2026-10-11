"use client";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/icon";
import { MOBILE_NAV_TABS, isNavItemActive } from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";

/** Canonical mobile bottom tab bar — approved Phase 2A product decision
 * (see src/lib/navigation/nav-config.ts). Phones only (hidden from `md:`); tablets use the hamburger drawer, desktop the horizontal navigation. */
export function BottomTabBar() {
  const t = useI18n();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("Primary")}
      className="fixed bottom-0 left-0 right-0 z-10 flex h-16 items-stretch justify-around border-t border-outline-variant bg-surface-container-lowest pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {MOBILE_NAV_TABS.map((item) => {
        const active = isNavItemActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-[40px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium sm:text-label-caps",
              active ? "text-secondary" : "text-on-surface-variant",
            )}
          >
            <Icon name={item.icon} filled={active} className="text-[22px]" aria-hidden />
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
