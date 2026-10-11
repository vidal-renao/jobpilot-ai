import { timingSafeEqual } from "node:crypto";
import { ingestAlertEmail } from "@/lib/domain/ingestion/inbound";
import { inboundEmail } from "@/lib/validations/inbound-email";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2_000_000;

function authorized(request: Request) {
  const secret = process.env.INBOUND_EMAIL_SECRET;
  if (!secret || secret.length < 32) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BYTES) return Response.json({ error: "Payload too large" }, { status: 413 });
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BYTES) return Response.json({ error: "Payload too large" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = inboundEmail.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid payload" }, { status: 400 });
  // Forwarded alerts have no session: they belong to the single configured owner (private via RLS).
  const owner = process.env.INBOUND_EMAIL_OWNER_ID ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner)) return Response.json({ error: "Inbound channel not configured" }, { status: 503 });
  try {
    const result = await ingestAlertEmail(parsed.data, owner);
    return Response.json(result, { status: result.ignored ? 202 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Ingestion failed" }, { status: 503 });
  }
}
