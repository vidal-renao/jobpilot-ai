"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

/**
 * Minimal, functional sign-in/sign-up page. Stitch has no auth screens to
 * build against (docs/STITCH_DESIGN_INVENTORY.md §1 "Flows NOT covered") —
 * this deliberately does not invent a polished auth product, it's the
 * smallest addition the existing Supabase Auth infrastructure (Phase 1B)
 * needs to let a real user exercise Master Career Profile CRUD (Phase 2C).
 * Built from existing UI primitives only, no new visual design.
 */
export default function LoginPage() {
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
    const supabase = createClient();

    if (mode === "sign-in") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      setLoading(false);
      if (signInError) {
        setError(signInError.message);
        return;
      }
      router.push("/");
      router.refresh();
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    });
    setLoading(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    if (!data.session) {
      setInfo("Check your email to confirm your account, then sign in.");
      setMode("sign-in");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
        <h1 className="text-headline-md font-semibold text-on-surface">JobPilot AI</h1>
        <p className="mt-1 text-body-sm text-on-surface-variant">
          {mode === "sign-in" ? "Sign in to your account" : "Create your account"}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <Input
            id="email"
            type="email"
            label="Email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="password"
            type="password"
            label="Password"
            required
            minLength={6}
            autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            helperText={mode === "sign-up" ? "At least 6 characters." : undefined}
          />

          {error && (
            <p role="alert" className="text-body-sm text-error">
              {error}
            </p>
          )}
          {info && (
            <p role="status" className="text-body-sm text-on-tertiary-container">
              {info}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full justify-center">
            {mode === "sign-in" ? "Sign in" : "Create account"}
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
          {mode === "sign-in"
            ? "Don't have an account? Create one"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
