#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { renderResumeHtml } from "./render.mjs";

async function htmlToTaggedPdf(html) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: "Letter",
      printBackground: true,
      tagged: true,
      margin: { top: "0.5in", bottom: "0.5in", left: "0.5in", right: "0.5in" },
    });
  } finally {
    await browser.close();
  }
}

export async function exportPdfBuffer({
  profilePath,
  masterPath,
  selectionsPath,
  template,
} = {}) {
  const html = await renderResumeHtml({ profilePath, masterPath, selectionsPath, template, inlineCss: true });
  return await htmlToTaggedPdf(html);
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
