"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { completeEmailSignIn } from "@/lib/supabase/email-link";

export default function ConfirmEmailPage() {
  const t = useI18n();
  const [failed, setFailed] = useState(false);
  const attempt = useRef<Promise<boolean> | null>(null);
  useEffect(() => {
    let active = true;
    if (!attempt.current) {
      const fragment = window.location.hash;
      // Remove bearer credentials before initializing SDKs or navigating elsewhere.
      window.history.replaceState({}, "", "/auth/confirm");
      attempt.current = completeEmailSignIn(fragment).catch(() => false);
    }
    void attempt.current.then((success) => {
      if (!active) return;
      if (success) window.location.replace("/");
      else setFailed(true);
    });
    return () => { active = false; };
  }, []);

  return <div className="flex min-h-full items-center justify-center px-4 py-16">
    <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
      <h1 className="text-headline-md font-semibold">JobPilot AI</h1>
      {failed ? <>
        <p role="alert" className="mt-4 text-body-sm text-error">{t("El enlace no es válido o ha caducado. Solicita uno nuevo y abre el mensaje más reciente.")}</p>
        <Link href="/login" className="mt-4 block text-secondary underline">{t("Volver al acceso")}</Link>
      </> : <p role="status" className="mt-4 text-body-sm">{t("Verificando tu enlace de acceso…")}</p>}
    </div>
  </div>;
}
