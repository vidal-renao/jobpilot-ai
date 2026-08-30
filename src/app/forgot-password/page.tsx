"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("vidalrenao.lab@outlook.com");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    // Use the same @supabase/ssr browser client as the rest of JobPilot.
    // For PKCE recovery this stores the code verifier in a cookie so the
    // ?code=... returned from the email can be exchanged on reset-password.
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    setLoading(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }

    setMessage(
      "Recovery email sent. Open the newest email link in this same browser so the secure recovery session can be completed.",
    );
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
        <h1 className="text-headline-md font-semibold text-on-surface">Recover JobPilot AI</h1>
        <p className="mt-1 text-body-sm text-on-surface-variant">
          Send a secure recovery link to your email.
        </p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <Input
            id="email"
            type="email"
            label="Email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
          {message && <p role="status" className="text-body-sm text-on-tertiary-container">{message}</p>}
          <Button type="submit" loading={loading} className="w-full justify-center">
            Send recovery email
          </Button>
        </form>
        <Link href="/login" className="mt-4 block text-center text-body-sm text-secondary hover:underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
