import { describe, test, expect } from "bun:test";
import { renderTypstPdf } from "../scripts/render-typst.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("renderTypstPdf", () => {
  test("produces a PDF buffer from minimal fixtures", async () => {
    const pdf = await renderTypstPdf({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(pdf).toBeInstanceOf(Buffer);
    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(pdf.slice(0, 5).toString()).toBe("%PDF-");
  }, 15000);
});
