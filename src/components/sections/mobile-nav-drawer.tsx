"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Icon } from "@/components/ui/icon";
import { ChevronGlyph, CloseGlyph } from "@/components/ui/nav-glyphs";
import { LanguageSwitcher } from "./language-switcher";
import { InstallApp } from "@/components/pwa/install-app";
import { ProfessionalProfileSelector } from "./professional-profile-selector";
import { DESKTOP_NAV_FOOTER, DESKTOP_NAV_PRIMARY, NAV_CHILDREN, PROFILE_NAV, isNavItemActive } from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";

interface Props {
  open: boolean;
  onClose: () => void;
  email: string;
  profiles: { id: string; name: string }[];
  activeProfileId: string;
  onProfileChange: (id: string) => void;
  onSignOut: () => void;
}

/**
 * Off-canvas navigation for phones and tablets (hidden from `lg:` up, where the horizontal
 * navigation is shown). Full functional parity: every section, profile sub-sections, the
 * application inbox, active profile, language, help, settings and sign-out.
 */
export function MobileNavDrawer({ open, onClose, email, profiles, activeProfileId, onProfileChange, onSignOut }: Props) {
  const t = useI18n();
  const pathname = usePathname();
  const closeButton = useRef<HTMLButtonElement>(null);
  const [profileOpen, setProfileOpen] = useState(pathname.startsWith("/profile"));

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  const link = (item: { href: string; label: string; icon: string }, nested = false) => {
    const active = nested ? pathname === item.href : isNavItemActive(pathname, item.href);
    return (
      <Link key={item.href} href={item.href} onClick={onClose} aria-current={active ? "page" : undefined}
        className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors", nested && "min-h-10 pl-11 text-[13px]",
          active ? "bg-blue-50 text-[#0058be]" : "text-slate-700 hover:bg-slate-50")}>
        {!nested && <Icon name={item.icon} filled={active} className="text-[20px]" aria-hidden />}
        {t(item.label)}
      </Link>
    );
  };

  return (
    <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!open}>
      <div onClick={onClose} className={cn("absolute inset-0 bg-slate-950/40 transition-opacity duration-200", open ? "opacity-100" : "opacity-0")} />
      <aside role="dialog" aria-modal="true" aria-label={t("Menú")} inert={!open}
        className={cn("absolute inset-y-0 left-0 flex w-[86vw] max-w-sm flex-col bg-white shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none",
          open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
          <span className="flex items-center gap-2 font-headline text-lg font-bold"><span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0058be] text-white">JP</span>JobPilot<span className="text-[#0058be]">AI</span></span>
          <button ref={closeButton} type="button" onClick={onClose} aria-label={t("Cerrar menú")} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-50"><CloseGlyph /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-4 rounded-xl bg-slate-50 p-3">
            <p className="mb-2 text-xs font-medium text-slate-500">{t("Perfil activo")}</p>
            {profiles.length
              ? <ProfessionalProfileSelector profiles={profiles} activeProfileId={activeProfileId} onChange={onProfileChange} />
              : <Link href="/profile/professional-profiles" onClick={onClose} className="text-sm font-semibold text-blue-700">{t("Crear perfil profesional")}</Link>}
          </div>

          <nav aria-label={t("Navegación principal")} className="flex flex-col gap-0.5">
            {DESKTOP_NAV_PRIMARY.map((item) => item.href === "/profile" ? (
              <div key={item.href}>
                <div className="flex items-center">
                  <div className="flex-1">{link(item)}</div>
                  <button type="button" onClick={() => setProfileOpen((v) => !v)} aria-expanded={profileOpen} aria-label={t("Secciones del perfil")} className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-50">
                    <ChevronGlyph className={cn("h-5 w-5 transition-transform", profileOpen && "rotate-180")} />
                  </button>
                </div>
                {profileOpen && <div className="flex flex-col gap-0.5 py-1">{PROFILE_NAV.map((child) => link(child, true))}</div>}
              </div>
            ) : (
              <div key={item.href}>
                {link(item)}
                {NAV_CHILDREN[item.href]?.map((child) => link(child, true))}
              </div>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-0.5 border-t border-slate-100 pt-4">
            {DESKTOP_NAV_FOOTER.map((item) => link(item))}
            <InstallApp variant="menu" />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <LanguageSwitcher />
          <p className="truncate text-xs text-slate-500">{email}</p>
          <button type="button" onClick={onSignOut} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"><Icon name="logout" className="text-[20px]" aria-hidden />{t("Cerrar sesión")}</button>
        </div>
      </aside>
    </div>
  );
}
