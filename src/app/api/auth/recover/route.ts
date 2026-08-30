import { NextResponse } from "next/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function sendRecovery(request: Request, email: string) {
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    return NextResponse.json({ error: "Auth configuration is unavailable." }, { status: 500 });
  }

  const origin = new URL(request.url).origin;
  const redirectTo = `${origin}/reset-password`;

  // Intentionally omit code_challenge/code_challenge_method. Recovery links
  // therefore establish the session from the email callback itself and do not
  // depend on a PKCE verifier stored in the browser that initiated the reset.
  const response = await fetch(
    `${supabaseUrl}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      method: "POST",
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
      cache: "no-store",
    },
  );

  if (!response.ok) {
    let message = "Unable to send the recovery email.";
    try {
      const payload = (await response.json()) as {
        msg?: string;
        message?: string;
        error_description?: string;
      };
      message = payload.msg ?? payload.message ?? payload.error_description ?? message;
    } catch {
      // Keep generic message when the Auth service does not return JSON.
    }
    return NextResponse.json({ error: message }, { status: response.status });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: unknown };
    const email = typeof body.email === "string" ? body.email.trim() : "";
    return await sendRecovery(request, email);
  } catch {
    return NextResponse.json(
      { error: "Unable to send the recovery email." },
      { status: 500 },
    );
  }
}
