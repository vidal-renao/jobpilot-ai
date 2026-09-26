import { exportAccountData } from "@/lib/domain/settings";
import { DomainError } from "@/lib/domain/shared/errors";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await exportAccountData(), { headers: {
      "Content-Disposition": 'attachment; filename="jobpilot-datos.json"', "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    return Response.json({ error: "No se pudieron exportar tus datos." }, { status: error instanceof DomainError && error.code === "unauthenticated" ? 401 : 500 });
  }
}
