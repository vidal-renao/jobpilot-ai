import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncMailConnections } from "@/lib/domain/ingestion/mail-sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const recent = new Map<string, number>();
const COOLDOWN_MS = 2 * 60 * 1000;

/** On-demand read of the signed-in user's own mailboxes (same approved path as the daily cron). */
export async function POST(request?: Request) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const last = recent.get(user.id) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) return NextResponse.json({ error: "Espera un par de minutos antes de volver a leer." }, { status: 429 });
  recent.set(user.id, Date.now());
  try {
    const rescan = request ? new URL(request.url).searchParams.get("history") === "1" : false;
    const result = await syncMailConnections({ userId: user.id, ...(rescan ? {rescan:true} : {}) });
    if (result.skipped) return NextResponse.json({ error: "La integración con Microsoft no está configurada." }, { status: 503 });
    const totals = result.connections.reduce((acc, c) => ({
      alerts: acc.alerts + ("alerts" in c ? c.alerts ?? 0 : 0),
      written: acc.written + ("written" in c ? c.written ?? 0 : 0),
      events: acc.events + ("events" in c ? (c.events ?? 0) + (c.backfilled ?? 0) : 0),
      errors: acc.errors + ("error" in c ? 1 : 0),
    }), { alerts: 0, written: 0, errors: 0, events: 0 });
    return NextResponse.json(totals, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "No se pudo leer el correo. Inténtalo más tarde." }, { status: 503 });
  }
}
