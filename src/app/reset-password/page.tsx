"use client";
import {LanguageSwitcher} from "@/components/sections/language-switcher";
import { useI18n } from "@/lib/i18n/provider";


import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createRecoveryClient } from "@/lib/supabase/recovery-client";

export default function ResetPasswordPage() {
  const t = useI18n();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function establishRecoverySession() {
      const supabase = createRecoveryClient();
      setCheckingSession(true);
      setError(null);

      try {
        const url = new URL(window.location.href);
        const hash = new URLSearchParams(window.location.hash.slice(1));
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        const errorDescription = hash.get("error_description");

        if (errorDescription) {
          throw new Error(decodeURIComponent(errorDescription.replace(/\+/g, " ")));
        }

        if (accessToken && refreshToken) {
          const { error: setSessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (setSessionError) throw setSessionError;
          window.history.replaceState({}, document.title, url.pathname);
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        if (!data.session) {
          throw new Error(
            "Recovery session is missing or expired. Request a new reset email and open the newest link.",
          );
        }

        if (mounted) setSessionReady(true);
      } catch (sessionSetupError) {
        if (mounted) {
          setSessionReady(false);
          setError(
            sessionSetupError instanceof Error
              ? sessionSetupError.message
              : "Unable to establish the recovery session.",
          );
        }
      } finally {
        if (mounted) setCheckingSession(false);
      }
    }

    establishRecoverySession();
    return () => {
      mounted = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!sessionReady) {
      setError(t("Recovery session is not ready. Request a new reset email and open the newest link."));
      return;
    }
    if (password.length < 12) {
      setError(t("Use at least 12 characters."));
      return;
    }
    if (password !== confirm) {
      setError(t("Passwords do not match."));
      return;
    }

    setLoading(true);
    const supabase = createRecoveryClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await supabase.auth.signOut();
    router.push("/login?password=updated");
    router.refresh();
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="text-headline-md font-semibold text-on-surface">{t("Set a new password")}</h1>
        <p className="mt-1 text-body-sm text-on-surface-variant">{t("Choose a strong password for your JobPilot AI account.")}</p>
        <p className="mt-4 text-body-sm">{t("Esta contraseña pertenece a una cuenta compartida. Cambiarla también afecta a otras aplicaciones que usan la misma cuenta.")}</p>

        {checkingSession && (
          <p role="status" className="mt-4 text-body-sm text-on-surface-variant">{t("Validating your secure recovery link…")}</p>
        )}

        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <Input
            id="password"
            type="password"
            label={t("New password")}
            required
            minLength={12}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            id="confirm"
            type="password"
            label={t("Confirm password")}
            required
            minLength={12}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
          <Button
            type="submit"
            loading={loading || checkingSession}
            disabled={!sessionReady || checkingSession}
            className="w-full justify-center"
          >{t("Update password")}</Button>
        </form>
      </div>
    </div>
  );
}
