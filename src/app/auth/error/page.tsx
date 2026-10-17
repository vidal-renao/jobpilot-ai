"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";

export default function AuthErrorPage() {
  const t = useI18n();
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-headline-md font-semibold">{t("No se pudo completar el acceso")}</h1>
      <p role="alert" className="mt-4 text-body-sm">{t("El acceso se canceló o caducó. Vuelve a intentarlo desde el mismo navegador. Tu contraseña no ha cambiado.")}</p>
      <Link href="/login" className="mt-6 inline-block text-secondary underline">{t("Volver al inicio de sesión")}</Link>
    </main>
  );
}
