"use client";
import {LanguageSwitcher} from "@/components/sections/language-switcher";
import { useI18n } from "@/lib/i18n/provider";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const t = useI18n();
  const router = useRouter();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      const supabase = createClient();

      if (mode === "sign-in") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) {
          setError(signInError.code === "invalid_credentials"
            ? "El correo electrónico o la contraseña no coinciden. Usa el correo con el que creaste tu cuenta, no tu nombre de usuario. Revisa ambos datos o pulsa «¿Olvidaste tu contraseña?» para recuperarla."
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
          <Input id="password" type="password" label={t("Contraseña")} required minLength={mode === "sign-up" ? 6 : undefined} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} helperText={mode === "sign-up" ? t("Al menos 6 caracteres.") : t("Distingue entre mayúsculas y minúsculas.")} />

          {mode === "sign-in" && (
            <div className="-mt-1 text-right">
              <Link href="/forgot-password" className="text-body-sm font-medium text-secondary hover:underline">{t("¿Olvidaste tu contraseña?")}</Link>
            </div>
          )}

          {error && <p role="alert" className="text-body-sm text-error">{t(error)}</p>}
          {info && <p role="status" className="text-body-sm text-on-tertiary-container">{t(info)}</p>}

          <Button type="submit" loading={loading} className="w-full justify-center">
            {mode === "sign-in" ? t("Iniciar sesión") : t("Crear cuenta")}
          </Button>
        </form>

        <button
          type="button"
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
