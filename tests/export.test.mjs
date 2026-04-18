import { describe, test, expect } from "bun:test";
import { exportPdfBuffer } from "../scripts/export-pdf.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("exportPdfBuffer", () => {
  test("produces a PDF without embedded selections attachment", async () => {
    const pdfBytes = await exportPdfBuffer({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);

    const asString = new TextDecoder("latin1").decode(pdfBytes);
    expect(asString).not.toContain("selections.yaml");
  }, 30000);
});
