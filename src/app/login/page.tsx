"use client";
import {LanguageSwitcher} from "@/components/sections/language-switcher";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { requestEmailSignIn } from "@/lib/supabase/email-link";

export default function LoginPage() {
  const t = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [emailLink, setEmailLink] = useState(true);
  const submitting = useRef(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [clock, setClock] = useState(0);
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - clock) / 1000));
  const waitingForResend = mode === "sign-in" && emailLink && cooldownSeconds > 0;

  useEffect(() => {
    if (!cooldownUntil) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= cooldownUntil) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  function startResendCooldown() {
    const now = Date.now();
    setClock(now);
    setCooldownUntil(now + 60_000);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || (mode === "sign-in" && emailLink && Date.now() < cooldownUntil)) return;
    submitting.current = true;
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "sign-in" && emailLink) {
        const { error: linkError } = await requestEmailSignIn(email, window.location.origin);
        if (linkError) {
          if (linkError.status === 429) startResendCooldown();
          setError(linkError.status === 429
            ? "Has solicitado demasiados enlaces. Espera unos minutos antes de volver a intentarlo."
            : "No se pudo enviar el enlace. Comprueba el correo o utiliza el acceso con contraseña.");
          return;
        }
        startResendCooldown();
        setInfo("Si tu cuenta admite este acceso, recibirás un enlace de un solo uso. Abre el mensaje más reciente. Tu contraseña no cambia.");
        return;
      }
      const supabase = createClient();

      if (mode === "sign-in") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) {
          setError(signInError.code === "invalid_credentials"
            ? "El correo o la contraseña no coinciden. Si cambiaste la contraseña en otra aplicación que comparte esta cuenta, usa la más reciente o entra con un enlace por correo."
            : "No se pudo iniciar sesión. Inténtalo de nuevo en unos minutos. Si aún no has confirmado tu cuenta, revisa tu correo.");
          return;
        }
        router.push("/");
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({ email: email.trim(), password });
      if (signUpError) {
        setError(t("No se pudo crear la cuenta. Comprueba el correo y usa una contraseña de al menos 6 caracteres. Si ya tienes cuenta, inicia sesión o recupera tu contraseña."));
        return;
      }
      if (!data.session) {
        setInfo("Revisa tu correo para confirmar la cuenta. Después podrás iniciar sesión.");
        setMode("sign-in");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(t("No se pudo conectar con el servicio. Comprueba tu conexión e inténtalo de nuevo."));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6"><div className="mb-4 flex justify-end"><LanguageSwitcher/></div>
        <h1 className="text-headline-md font-semibold text-on-surface">JobPilot AI</h1>
        <p className="mt-1 text-body-sm text-on-surface-variant">
          {mode === "sign-in" ? t("Inicia sesión en tu cuenta") : t("Crea tu cuenta")}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <Input id="email" type="email" label={t("Correo electrónico")} placeholder={t("nombre@ejemplo.com")} helperText={t("Usa tu correo electrónico, no tu nombre de usuario.")} required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {(mode === "sign-up" || !emailLink) && <Input id="password" type="password" label={t("Contraseña")} required minLength={mode === "sign-up" ? 6 : undefined} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} helperText={mode === "sign-up" ? t("Al menos 6 caracteres.") : t("Distingue entre mayúsculas y minúsculas.")} />}
          {mode === "sign-in" && emailLink && <p className="text-body-sm text-on-surface-variant">{t("Entra con un enlace enviado a tu correo, sin cambiar tu contraseña ni la de tus otras aplicaciones.")}</p>}

          {mode === "sign-in" && !emailLink && (
            <div className="-mt-1 text-right">
              <Link href="/forgot-password" className="text-body-sm font-medium text-secondary hover:underline">{t("¿Olvidaste tu contraseña?")}</Link>
            </div>
          )}

          {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
          {info && <p role="status" className="text-body-sm text-on-tertiary-container">{t(info)}</p>}

          <Button type="submit" loading={loading} disabled={waitingForResend} className="w-full justify-center">
            {waitingForResend ? `${t("Volver a enviar en")} ${cooldownSeconds}s` : mode === "sign-in" ? t(emailLink ? "Enviar enlace de acceso" : "Iniciar sesión") : t("Crear cuenta")}
          </Button>
        </form>
        {mode === "sign-in" && <button type="button" disabled={loading} onClick={() => { setEmailLink(!emailLink); setError(null); setInfo(null); }} className="mt-4 w-full text-center text-body-sm text-secondary hover:underline">{t(emailLink ? "Entrar con contraseña" : "Entrar con enlace por correo")}</button>}

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setMode((m) => (m === "sign-in" ? "sign-up" : "sign-in"));
            setError(null);
            setInfo(null);
          }}
          className="mt-4 w-full text-center text-body-sm text-secondary hover:underline"
        >
          {mode === "sign-in" ? t("¿No tienes cuenta? Crea una") : t("¿Ya tienes cuenta? Inicia sesión")}
        </button>
      </div>
    </div>
  );
}
