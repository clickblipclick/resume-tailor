import { describe, test, expect } from "bun:test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { renderResumeHtml } from "../scripts/render.mjs";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

function runWeasyprint(htmlPath, pdfPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn("weasyprint", [htmlPath, pdfPath], { stdio: "pipe" });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`weasyprint exit ${code}: ${stderr}`))
    );
  });
}

describe("WeasyPrint CSS compatibility", () => {
  test("renders minimal resume to a valid PDF without errors", async () => {
    const html = await renderResumeHtml({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
      inlineCss: true,
    });

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "wp-test-"));
    const htmlPath = path.join(tmpDir, "test.html");
    const pdfPath = path.join(tmpDir, "test.pdf");

    // Strip external font links so WeasyPrint doesn't make network requests
    const offlineHtml = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>/g, "")
                            .replace(/<link[^>]+fonts\.gstatic\.com[^>]*>/g, "");

    try {
      await fs.writeFile(htmlPath, offlineHtml);
      await runWeasyprint(htmlPath, pdfPath);
      const pdfBytes = await fs.readFile(pdfPath);
      expect(pdfBytes.byteLength).toBeGreaterThan(1000);
      const header = new TextDecoder("latin1").decode(pdfBytes.slice(0, 5));
      expect(header).toBe("%PDF-");
    } finally {
      await fs.rm(tmpDir, { recursive: true });
    }
  }, 30000);
});
