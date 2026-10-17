import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  let destination = "/auth/error";

  if (code && !url.searchParams.has("error")) {
    try {
      const client = await createClient();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) destination = "/";
    } catch {
      // Never put provider errors, codes or credentials into logs or URLs.
    }
  }

  // Fixed, same-origin target: ignore next and forwarded host parameters.
  // A relative Location also avoids Next's localhost normalization crossing
  // between independent apps on IPv4/IPv6 during local development.
  const response = new NextResponse(null, { status: 303, headers: { Location: destination } });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
