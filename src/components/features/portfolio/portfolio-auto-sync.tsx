"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { autoSyncPortfolioOnOpen } from "@/app/(dashboard)/profile/sources/actions";

/** Invisible: keeps the Master Career Profile in step with the portfolio whenever the app is opened. */
export function PortfolioAutoSync() {
  const router = useRouter();
  useEffect(() => {
    let cancelled = false;
    void autoSyncPortfolioOnOpen().then((result) => { if (!cancelled && result.success && result.data.changed) router.refresh(); });
    return () => { cancelled = true; };
  }, [router]);
  return null;
}
