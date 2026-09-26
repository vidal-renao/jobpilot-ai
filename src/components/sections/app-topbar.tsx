"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Icon } from "@/components/ui/icon";
import { ProfessionalProfileSelector } from "@/components/sections/professional-profile-selector";
import { createClient } from "@/lib/supabase/client";
import { selectActiveProfile } from "@/app/(dashboard)/profile-selection";
import {
  DESKTOP_NAV_FOOTER,
  DESKTOP_NAV_PRIMARY,
  MOBILE_MORE_ITEMS,
  isNavItemActive,
} from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";

export interface AppTopBarProps {
  /** Overrides the auto-derived title (from the current route's nav item).
   * Shown on mobile, where the sidebar (and its search) is hidden. */
  pageTitle?: string;
  profiles: { id: string; name: string }[];
  activeProfileId: string;
  initials: string;
}

const ALL_NAV_ITEMS = [
  ...DESKTOP_NAV_PRIMARY,
  ...DESKTOP_NAV_FOOTER,
  ...MOBILE_MORE_ITEMS,
];

/** Canonical top bar — DESIGN_NORMALIZATION_PLAN.md §4. */
export function AppTopBar({ pageTitle, profiles, activeProfileId, initials }: AppTopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const derivedTitle =
    pageTitle ??
    ALL_NAV_ITEMS.find((item) => isNavItemActive(pathname, item.href))
      ?.label ??
    "JobPilot AI";

  const profileSelector = profiles.length ? (
    <ProfessionalProfileSelector
      profiles={profiles}
      activeProfileId={activeProfileId}
      onChange={(id) => startTransition(async () => {
        try { const result = await selectActiveProfile(id); setError(result.error); }
        catch { setError("No se pudo cambiar de perfil."); }
      })}
    />
  ) : <Link href="/profile/professional-profiles" className="text-sm text-blue-700">Crear perfil profesional</Link>;

  return (
    <div className="sticky top-0 z-10 border-b border-outline-variant bg-surface">
      <header className="flex h-16 items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-4">
          <h1 className="text-headline-md font-semibold text-on-surface lg:hidden">
            {derivedTitle}
          </h1>
          <div className="hidden lg:flex">
            <form action="/jobs" className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant"
                aria-hidden
              />
              <input
                type="search"
                name="q"
                aria-label="Buscar ofertas"
                placeholder="Search jobs..."
                className="h-10 w-72 rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-3 text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/50"
              />
            </form>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Desktop only — on mobile this moves to its own full-width row
              below (src/components/sections/app-topbar.tsx), because at
              ~390px this row plus the icon cluster doesn't fit alongside it
              (found during Phase 2B mobile verification — real overflow,
              not the pre-existing icon-placeholder). Matches the actual
              Stitch mobile top bar, which doesn't show this selector inline
              either (docs/STITCH_DESIGN_INVENTORY.md §1 mobile Dashboard). */}
          <div className="hidden lg:block">{profileSelector}</div>

          {/* Settings shortcut — desktop only; reachable via the mobile
              "More" tab instead, preserving functional parity without
              crowding the mobile header row. */}
          <Link
            href="/settings"
            aria-label="Settings"
            className="hidden h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high lg:flex"
          >
            <Icon name="settings" className="text-[22px]" aria-hidden />
          </Link>

          <div
            className="hidden h-8 w-px bg-outline-variant lg:block"
            aria-hidden="true"
          />

          {/* Avatar / user menu. Profile/Settings are placeholders; Logout is
              wired to the real Supabase session now that /login exists
              (Phase 2C). */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="User menu"
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border border-outline-variant bg-primary text-body-sm font-semibold text-on-primary hover:ring-2 hover:ring-secondary-container",
              )}
            >
              {initials}
            </button>
            {menuOpen && (
              <ul
                role="menu"
                className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-outline-variant bg-surface-container-lowest py-1 shadow-[0_4px_6px_-1px_rgb(0_0_0_/_0.05),0_2px_4px_-2px_rgb(0_0_0_/_0.05)]"
              >
                <li role="none">
                  <Link
                    role="menuitem"
                    href="/profile"
                    className="block px-3 py-2 text-body-sm text-on-surface hover:bg-surface-container-high"
                    onClick={() => setMenuOpen(false)}
                  >
                    Profile
                  </Link>
                </li>
                <li role="none">
                  <Link
                    role="menuitem"
                    href="/settings"
                    className="block px-3 py-2 text-body-sm text-on-surface hover:bg-surface-container-high"
                    onClick={() => setMenuOpen(false)}
                  >
                    Settings
                  </Link>
                </li>
                <li role="none">
                  <button
                    role="menuitem"
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      const supabase = createClient();
                      await supabase.auth.signOut();
                      router.push("/login");
                      router.refresh();
                    }}
                    className="block w-full px-3 py-2 text-left text-body-sm text-on-surface hover:bg-surface-container-high"
                  >
                    Logout
                  </button>
                </li>
              </ul>
            )}
          </div>
        </div>
      </header>
      {pending && <p role="status" className="px-4 text-sm">Cambiando perfil…</p>}
      {error && <p role="alert" className="px-4 text-sm text-error">{error}</p>}

      {/* Mobile-only row: the Professional Profile selector, full width and
          easily tappable, instead of crammed into the header's icon cluster. */}
      <div className="border-t border-outline-variant px-4 py-2 lg:hidden">
        {profileSelector}
      </div>
    </div>
  );
}
