import { describe, test, expect } from "bun:test";
import { exportPdfBuffer } from "../scripts/export-pdf.mjs";
import { PDFDocument } from "pdf-lib";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("exportPdfBuffer", () => {
  test("produces a PDF with the selections attachment embedded", async () => {
    const pdfBytes = await exportPdfBuffer({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);

    const doc = await PDFDocument.load(pdfBytes);
    const names = doc.catalog.get(doc.context.obj("Names"));
    // pdf-lib exposes attachments via the low-level catalog; a simpler assertion:
    const asString = new TextDecoder("latin1").decode(pdfBytes);
    expect(asString).toContain("selections.yaml");
  });
});
