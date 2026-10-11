import { z } from "zod";
import { getPackage } from "@/lib/domain/applications/package";
import { DomainError } from "@/lib/domain/shared/errors";
import { loadPhoto } from "@/lib/documents/photo";
import { renderApplicationCvPdf, renderLetterPdf } from "@/lib/documents/application-pdf";
import { renderApplicationCvDocx, renderLetterDocx } from "@/lib/documents/application-docx";
import { fileName } from "@/lib/documents/style";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DOCS = { "cv.pdf": ["CV", "pdf"], "cv.docx": ["CV", "docx"], "letter.pdf": ["Letter", "pdf"], "letter.docx": ["Letter", "docx"] } as const;
const TYPES = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } as const;

/** Owner-only download of a prepared CV / cover letter (RLS through the session client). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; doc: string }> }) {
  const { id, doc } = await params;
  if (!z.uuid().safeParse(id).success || !(doc in DOCS)) return Response.json({ error: "Documento no disponible" }, { status: 404 });
  const [kind, ext] = DOCS[doc as keyof typeof DOCS];
  try {
    const pkg = await getPackage(id);
    if (!pkg) return Response.json({ error: "Documento no disponible" }, { status: 404 });
    const job = { company: pkg.job.company, location: pkg.job.location, contact: pkg.contact };
    const photo = await loadPhoto(pkg.cv.person.photoUrl);
    const body = kind === "CV"
      ? ext === "pdf" ? await renderApplicationCvPdf(pkg.cv, photo) : await renderApplicationCvDocx(pkg.cv, photo)
      : ext === "pdf" ? await renderLetterPdf(pkg.letter, pkg.cv, job, photo) : await renderLetterDocx(pkg.letter, pkg.cv, job, photo);
    return new Response(new Uint8Array(body), { headers: {
      "Content-Type": TYPES[ext], "Content-Disposition": `attachment; filename="${fileName(kind, pkg.cv.person.name, pkg.locale, ext)}"`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    return Response.json({ error: "No se pudo generar el documento." }, { status: error instanceof DomainError && error.code === "unauthenticated" ? 401 : 500 });
  }
}
