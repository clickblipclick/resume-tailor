#!/usr/bin/env bun
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { renderResumeHtml } from "./render.mjs";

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

async function htmlToPdf(html) {
  const offlineHtml = html
    .replace(/<link[^>]+fonts\.googleapis\.com[^>]*>/g, "")
    .replace(/<link[^>]+fonts\.gstatic\.com[^>]*>/g, "");

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-export-"));
  const htmlPath = path.join(tmpDir, "resume.html");
  const pdfPath = path.join(tmpDir, "resume.pdf");
  try {
    await fs.writeFile(htmlPath, offlineHtml);
    await runWeasyprint(htmlPath, pdfPath);
    return await fs.readFile(pdfPath);
  } finally {
    await fs.rm(tmpDir, { recursive: true });
  }
}

export async function exportPdfBuffer({
  profilePath,
  masterPath,
  selectionsPath,
  template,
} = {}) {
  const html = await renderResumeHtml({ profilePath, masterPath, selectionsPath, template, inlineCss: true });
  return await htmlToPdf(html);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const outFlag = args.indexOf("--out");
  const out = outFlag >= 0 ? args[outFlag + 1] : "resume.pdf";
  const selectionsPath = args.find((a, i) => !a.startsWith("--") && i !== outFlag + 1);

  const pdf = await exportPdfBuffer({ selectionsPath });
  await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await fs.writeFile(out, pdf);
  console.log(`Wrote ${out} (${pdf.byteLength} bytes)`);
}
