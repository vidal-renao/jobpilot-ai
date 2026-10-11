"use client";
import { useI18n } from "@/lib/i18n/provider";


import { LanguageSwitcher } from "./language-switcher";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { ProfessionalProfileSelector } from "@/components/sections/professional-profile-selector";
import { createClient } from "@/lib/supabase/client";
import { selectActiveProfile } from "@/app/(dashboard)/profile-selection";
import { DESKTOP_NAV_PRIMARY, isNavItemActive } from "@/lib/navigation/nav-config";
import { cn } from "@/lib/utils/cn";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import { HamburgerGlyph } from "@/components/ui/nav-glyphs";

export interface AppTopBarProps {
  pageTitle?: string;
  profiles: { id: string; name: string }[];
  activeProfileId: string;
  initials: string;
  email: string;
}

/** Two-level candidate portal: account utilities above the main navigation. */
export function AppTopBar({ profiles, activeProfileId, initials, email }: AppTopBarProps) {
  const t = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const changeProfile = (id: string) => startTransition(async () => {
    try { const result = await selectActiveProfile(id); setError(result.error); }
    catch { setError("No se pudo cambiar de perfil."); }
  });
  const signOut = async () => {
    try {
      const result = await createClient().auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
      setMenuOpen(false); setDrawerOpen(false); router.push("/login"); router.refresh();
    } catch { setError("No se pudo cerrar la sesión. Inténtalo de nuevo."); }
  };
  const account = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      if (!account.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); accountButton.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [menuOpen]);

  return (
    <header className="border-b border-slate-200 bg-white text-slate-900">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:p-3 focus:ring-2 focus:ring-blue-700">{t("Saltar al contenido")}</a>
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-10">
        <div className="flex min-h-16 items-center justify-between gap-3 py-3 sm:min-h-20 lg:min-h-24 lg:py-4">
          <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={() => setDrawerOpen(true)} aria-label={t("Abrir menú")} aria-expanded={drawerOpen} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden">
            <HamburgerGlyph className="h-7 w-7" />
          </button>
          <Link href="/" aria-label={t("JobPilot AI · Inicio")} className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0058be] font-headline text-xl font-bold text-white sm:h-12 sm:w-12">JP</span>
            <span className="font-headline text-lg font-bold tracking-tight sm:text-3xl">JobPilot<span className="text-[#0058be]"> AI</span></span>
            <span className="ml-3 hidden border-l border-slate-200 pl-5 text-sm text-slate-500 xl:block">{t("Tu espacio profesional")}</span>
          </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-4">
            <div className="hidden md:block"><LanguageSwitcher /></div>
            <Link href="/help" className="hidden items-center gap-1.5 rounded-md p-2 text-sm hover:text-blue-700 lg:flex"><Icon name="help" className="text-[19px]" aria-hidden />{t("Ayuda")}</Link>
            <Link href="/settings" aria-label={t("Ajustes")} className="hidden items-center gap-1.5 rounded-md p-2 text-sm hover:text-blue-700 lg:flex"><Icon name="settings" className="text-[20px]" aria-hidden /><span className="hidden sm:inline">{t("Ajustes")}</span></Link>
            <div ref={account} className="relative sm:border-l sm:border-slate-200 sm:pl-4" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false); }}>
              <button ref={accountButton} type="button" aria-expanded={menuOpen} aria-controls="account-options" aria-label={`${t("Mi cuenta")}: ${email}`} onClick={() => setMenuOpen(!menuOpen)} className="flex min-h-10 items-center gap-2 rounded-md p-1 text-sm font-medium hover:bg-slate-50">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{initials}</span>
                <span className="hidden max-w-64 truncate lg:inline">{email}</span>
                <span className="hidden sm:block"><Icon name="expand_more" className="text-[18px]" aria-hidden /></span>
              </button>
              {menuOpen && <div id="account-options" className="absolute right-0 z-30 mt-3 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                <p className="break-all border-b border-slate-100 px-3 py-3 text-xs text-slate-500">{email}</p>
                <Link href="/profile" onClick={() => setMenuOpen(false)} className="block rounded-md px-3 py-2.5 text-sm hover:bg-slate-50">{t("Mi perfil")}</Link>
                <Link href="/settings" onClick={() => setMenuOpen(false)} className="block rounded-md px-3 py-2.5 text-sm hover:bg-slate-50">{t("Ajustes de la cuenta")}</Link>
                <button type="button" onClick={signOut} className="w-full rounded-md px-3 py-2.5 text-left text-sm hover:bg-slate-50">{t("Cerrar sesión")}</button>
              </div>}
            </div>
          </div>
        </div>
        <div className="hidden flex-wrap items-center justify-between gap-x-5 border-t border-slate-100 lg:flex">
          <nav aria-label={t("Navegación principal")}>
            <ul className="flex flex-wrap gap-5 xl:gap-7">
              {DESKTOP_NAV_PRIMARY.map((item) => {
                const active = isNavItemActive(pathname, item.href);
                return <li key={item.href}><Link href={item.href} aria-current={active ? "page" : undefined} className={cn("block border-b-[3px] py-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-700", active ? "border-[#0058be] text-[#0058be]" : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-950")}>{t(item.label)}</Link></li>;
              })}
            </ul>
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-3 py-3" aria-busy={pending}>
            <span className="text-xs font-medium text-slate-500">{t("Perfil activo")}</span>
            {profiles.length ? <ProfessionalProfileSelector profiles={profiles} activeProfileId={activeProfileId} onChange={changeProfile} /> : <Link href="/profile/professional-profiles" className="text-sm font-semibold text-blue-700">{t("Crear perfil profesional")}</Link>}
          </div>
        </div>
        {pending && <p role="status" className="pb-3 text-sm text-slate-600">{t("Cambiando perfil…")}</p>}
        {error && <p role="alert" className="pb-3 text-sm text-error">{t(error)}</p>}
      </div>
      <MobileNavDrawer open={drawerOpen} onClose={closeDrawer} email={email} profiles={profiles} activeProfileId={activeProfileId} onProfileChange={changeProfile} onSignOut={signOut} />
    </header>
  );
}
