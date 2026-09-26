// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { validatePdfStructure, extractPdfText } from "./document";

function syntheticPdf() {
  const stream = "BT /F1 12 Tf 20 50 Td (Synthetic test document) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((obj, i) => { const offset = pdf.length; pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`; return offset; });
  const start = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}
describe("real PDF parser", () => {
  it("validates and extracts only the actual document text", async () => {
    await expect(validatePdfStructure(syntheticPdf())).resolves.toBeUndefined();
    expect(await extractPdfText(syntheticPdf())).toEqual({ text: "Synthetic test document", totalPages: 1 });
  });
  it("rejects a fake PDF header without creating document metadata", async () => {
    await expect(validatePdfStructure(new TextEncoder().encode("%PDF-not-a-document"))).rejects.toThrow("PDF no válido");
  });
});
