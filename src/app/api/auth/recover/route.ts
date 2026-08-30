import { NextResponse } from "next/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: unknown };
    const email = typeof body.email === "string" ? body.email.trim() : "";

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

    // Call GoTrue's recover endpoint directly and intentionally omit
    // code_challenge/code_challenge_method. This creates an implicit recovery
    // link whose callback carries access/refresh tokens in the URL fragment,
    // so it works even when the email is opened in another browser context.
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
        const payload = (await response.json()) as { msg?: string; message?: string; error_description?: string };
        message = payload.msg ?? payload.message ?? payload.error_description ?? message;
      } catch {
        // Keep the generic message if GoTrue did not return JSON.
      }
      return NextResponse.json({ error: message }, { status: response.status });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to send the recovery email." }, { status: 500 });
  }
}
