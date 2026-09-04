import { describe, expect, it } from "vitest";

import { DOCUMENT_MAX_BYTES, validatePdfFile } from "./documents";

function pdf(name = "cv.pdf", type = "application/pdf", size = 5) {
  return new File([new Uint8Array(size)], name, { type });
}

describe("validatePdfFile", () => {
  it("accepts a PDF within the configured limit", () => {
    expect(validatePdfFile(pdf())).toBeNull();
  });

  it("rejects non-PDF MIME types and misleading extensions", () => {
    expect(validatePdfFile(pdf("cv.pdf", "text/plain"))).toMatch(/Solo/);
    expect(validatePdfFile(pdf("cv.exe"))).toMatch(/extensión/);
  });

  it("rejects empty and oversized files", () => {
    expect(validatePdfFile(pdf("cv.pdf", "application/pdf", 0))).toMatch(/vacío/);
    expect(
      validatePdfFile(
        pdf("cv.pdf", "application/pdf", DOCUMENT_MAX_BYTES + 1),
      ),
    ).toMatch(/5 MB/);
  });
});
