#!/usr/bin/env bun
import fs from "node:fs/promises";
import yaml from "js-yaml";
import { PDFDocument } from "pdf-lib";
import { renderTypstPdf } from "./render.mjs";
import { paths } from "./lib/paths.mjs";

// Letter page usable height: (11in - 1in margins) * 96dpi = 960px
const PAGE_HEIGHT_PX = 960;
const LINE_HEIGHT_PX = 18;

export async function measureTypst({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  maxPages = 1,
} = {}) {
  // Render at letter size with gridlock active — the PDF page count is the truth
  const letterPdf = await renderTypstPdf({
    profilePath,
    masterPath,
    selectionsPath,
  });
  const letterDoc = await PDFDocument.load(letterPdf);
  const pages = letterDoc.getPageCount();

  // Also render auto-height to get content size for overflow estimates
  const autoPdf = await renderTypstPdf({
    profilePath,
    masterPath,
    selectionsPath,
    pageHeight: "auto",
  });
  const autoDoc = await PDFDocument.load(autoPdf);
  const autoPage = autoDoc.getPage(0);
  // Auto-height margin: 39pt top + 39pt bottom (matches grid-margin-y in template)
  const marginPt = 78;
  const contentPt = autoPage.getHeight() - marginPt;
  const contentPx = Math.round(contentPt * (96 / 72));

  const overflowPages = Math.max(0, pages - maxPages);
  const overflowPx = overflowPages > 0
    ? Math.max(0, contentPx - PAGE_HEIGHT_PX * maxPages)
    : 0;

  return {
    pages,
    max_pages: maxPages,
    content_px: contentPx,
    page_px: PAGE_HEIGHT_PX,
    overflow_px: overflowPx,
    overflow_lines: Math.ceil(overflowPx / LINE_HEIGHT_PX),
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const selectionsPath = args.find((a) => !a.startsWith("--"));
  let maxPages = 1;
  if (selectionsPath) {
    const sel = yaml.load(await fs.readFile(selectionsPath, "utf8"));
    if (sel?.max_pages) maxPages = sel.max_pages;
  }
  const result = await measureTypst({ selectionsPath, maxPages });
  console.log(JSON.stringify(result, null, 2));
}
