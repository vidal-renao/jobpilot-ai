"use client";
import {LanguageSwitcher} from "@/components/sections/language-switcher";
import { useI18n } from "@/lib/i18n/provider";


import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const t = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok) {
        setError(payload.error ?? "Unable to send the recovery email.");
        return;
      }

      setMessage(
        "Si existe una cuenta con ese correo, recibirás un enlace de recuperación. Abre el mensaje más reciente.",
      );
    } catch {
      setError(t("Unable to send the recovery email."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="text-headline-md font-semibold text-on-surface">{t("Recover JobPilot AI")}</h1>
        <p className="mt-1 text-body-sm text-on-surface-variant">{t("Send a secure recovery link to your email.")}</p>
        <p className="mt-4 text-body-sm">{t("Esta contraseña pertenece a una cuenta compartida. Cambiarla también afecta a otras aplicaciones que usan la misma cuenta.")}</p>
        <Link href="/login" className="mt-3 block text-secondary underline">{t("Entrar con enlace por correo sin cambiar la contraseña")}</Link>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <Input
            id="email"
            type="email"
            label={t("Email")}
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
          {message && <p role="status" className="text-body-sm text-on-tertiary-container">{t(message)}</p>}
          <Button type="submit" loading={loading} className="w-full justify-center">{t("Send recovery email")}</Button>
        </form>
        <Link href="/login" className="mt-4 block text-center text-body-sm text-secondary hover:underline">{t("Back to sign in")}</Link>
      </div>
    </div>
  );
}
