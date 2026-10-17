import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/logo";

export function PublicPage({ title, children }: { title: string; children: ReactNode }) {
  return <div lang="es" className="min-h-screen bg-background text-on-surface">
    <header className="border-b border-outline-variant bg-surface-container-lowest">
      <nav aria-label="Navegación pública" className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <Link href="/about" className="flex items-center gap-2 text-xl font-semibold"><LogoMark className="h-8 w-8" />JobPilot AI</Link>
        <Link href="/login" className="rounded-lg bg-primary px-5 py-3 text-on-primary">Iniciar sesión</Link>
      </nav>
    </header>
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="mb-8 text-3xl font-semibold">{title}</h1>
      <div className="space-y-8 text-base leading-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_a]:underline [&_li]:mb-2 [&_ul]:list-disc [&_ul]:pl-6">{children}</div>
    </main>
    <footer className="mx-auto flex max-w-4xl flex-wrap gap-x-6 gap-y-3 border-t border-outline-variant px-6 py-6 text-sm">
      <Link href="/about">Sobre JobPilot</Link><Link href="/privacy">Privacidad</Link><Link href="/terms">Condiciones de uso</Link>
      <a href="mailto:vidalrenao.lab@outlook.com">Contacto</a>
      <span>© {new Date().getFullYear()} Vidal Reñao Lopelo</span>
    </footer>
  </div>;
}
