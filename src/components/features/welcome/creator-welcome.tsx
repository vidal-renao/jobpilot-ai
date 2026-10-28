"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/provider";

const DISMISSED_KEY = "jobpilot-creator-welcome-v1";
const ENTRY_PATHS = new Set(["/", "/login", "/install"]);

/** A one-time introduction, with no account data or third-party tracking. */
export function CreatorWelcome() {
  const pathname = usePathname();
  const t = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ENTRY_PATHS.has(pathname)) return;
    try {
      if (window.localStorage.getItem(DISMISSED_KEY)) return;
    } catch { /* Storage can be unavailable in private browsing. */ }
    const timer = window.setTimeout(() => setOpen(true), 700);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const dismiss = () => {
    setOpen(false);
    try { window.localStorage.setItem(DISMISSED_KEY, "1"); }
    catch { /* Closing must still work when storage is blocked. */ }
  };

  return (
    <Modal open={open && ENTRY_PATHS.has(pathname)} onClose={dismiss} title={t("Want an app like this for your business?")}>
      <div className="flex flex-col gap-4">
        <p className="text-body-sm font-semibold text-primary">{t("Vidal Reñao Lopelo · IT Systems & Full-Stack Developer")}</p>
        <p className="text-body-md text-on-surface-variant">{t("I built JobPilot AI to make my own job search easier. I also build custom apps and automate repetitive business workflows.")}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a href="https://vidal-pro-portfolio.vercel.app/en#contact" target="_blank" rel="noopener noreferrer" onClick={dismiss} className="rounded-md bg-primary px-4 py-2 text-center text-body-md font-medium text-on-primary hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50">{t("Let’s discuss your project")}</a>
          <a href="https://vidal-pro-portfolio.vercel.app/en#projects" target="_blank" rel="noopener noreferrer" onClick={dismiss} className="rounded-md border border-outline-variant px-4 py-2 text-center text-body-md font-medium text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50">{t("Explore my work")}</a>
        </div>
        <Button variant="ghost" onClick={dismiss} className="self-start">{t("Continue to JobPilot")}</Button>
      </div>
    </Modal>
  );
}
