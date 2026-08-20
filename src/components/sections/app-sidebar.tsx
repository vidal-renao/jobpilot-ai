"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/icon";
import {
  DESKTOP_NAV_FOOTER,
  DESKTOP_NAV_PRIMARY,
  isNavItemActive,
  type NavItem,
} from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-body-md transition-colors",
        active
          ? "bg-secondary-container text-on-secondary-container"
          : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
      )}
    >
      <Icon name={item.icon} filled={active} className="text-[22px]" aria-hidden />
      {item.label}
    </Link>
  );
}

/** Canonical desktop sidebar — the single nav source of truth,
 * DESIGN_NORMALIZATION_PLAN.md §2. Hidden below `lg:`. */
export function AppSidebar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed left-0 top-0 hidden h-full w-[280px] flex-col border-r border-outline-variant bg-surface-container-lowest lg:flex"
    >
      <div className="flex h-16 items-center border-b border-outline-variant px-6">
        <span className="text-headline-md font-semibold text-on-surface">
          JobPilot AI
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
        <ul className="flex flex-col gap-1">
          {DESKTOP_NAV_PRIMARY.map((item) => (
            <li key={item.href}>
              <SidebarLink
                item={item}
                active={isNavItemActive(pathname, item.href)}
              />
            </li>
          ))}
        </ul>

        <ul className="flex flex-col gap-1 border-t border-outline-variant pt-4">
          {DESKTOP_NAV_FOOTER.map((item) => (
            <li key={item.href}>
              <SidebarLink
                item={item}
                active={isNavItemActive(pathname, item.href)}
              />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
