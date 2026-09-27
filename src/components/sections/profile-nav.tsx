"use client";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/icon";
import { PROFILE_NAV, isNavItemActive } from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";

/** Profile workspace sub-navigation — horizontal scrollable tabs on mobile,
 * vertical list on desktop. Single `lg:` structural breakpoint, consistent
 * with the rest of the shell (DESIGN_NORMALIZATION_PLAN.md §14). */
export function ProfileNav() {
  const t = useI18n();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("Profile sections")}
      className="flex gap-1 overflow-x-auto pb-2 lg:w-56 lg:shrink-0 lg:flex-col lg:overflow-visible lg:pb-0"
    >
      {PROFILE_NAV.map((item) => {
        const active = isNavItemActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-body-sm font-medium transition-colors",
              active
                ? "bg-secondary-container text-on-secondary-container"
                : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
            )}
          >
            <Icon name={item.icon} filled={active} className="text-[18px]" aria-hidden />
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
