
import { getTranslator } from "@/lib/i18n/server";
import Link from "next/link";

import { Icon } from "@/components/ui/icon";
import { SectionHeader } from "@/components/sections/section-header";
import { MOBILE_MORE_ITEMS } from "@/lib/navigation/nav-config";

/**
 * Mobile-only "More" destination — reachable from the bottom tab bar.
 * Surfaces the desktop sidebar items that don't fit in the 5-tab mobile bar
 * (Documents, Help, Settings), preserving full functional parity with
 * desktop per the approved mobile-parity product decision
 * (docs/DESIGN_NORMALIZATION_PLAN.md §3, CLAUDE.md canonical decisions).
 */
export default async function MorePage() {
  const t = await getTranslator();
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader title={t("Más opciones")} />
      <ul className="flex flex-col divide-y divide-outline-variant overflow-hidden rounded-lg border border-outline-variant">
        {MOBILE_MORE_ITEMS.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex items-center gap-3 bg-surface-container-lowest px-4 py-3 text-body-md text-on-surface hover:bg-surface-container-low"
            >
              <Icon name={item.icon} className="text-[20px] text-on-surface-variant" aria-hidden />
              {t(item.label)}
              <Icon
                name="chevron_right"
                className="ml-auto text-[20px] text-on-surface-variant"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
