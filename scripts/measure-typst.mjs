#!/usr/bin/env bun
import fs from "node:fs/promises";
import yaml from "js-yaml";
import { PDFDocument } from "pdf-lib";
import { renderTypstPdf } from "./render-typst.mjs";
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
  const autoPdf = await renderTypstPdf({
    profilePath,
    masterPath,
    selectionsPath,
    pageHeight: "auto",
  });
  const doc = await PDFDocument.load(autoPdf);
  const page = doc.getPage(0);
  // Auto-height: page height = content + top margin (36pt) + bottom margin (36pt)
  const pageHeightPt = page.getHeight();
  const marginPt = 72; // 0.5in top + 0.5in bottom
  const contentPt = pageHeightPt - marginPt;
  // Convert pt to px: 1pt = 96/72 px
  const contentPx = Math.round(contentPt * (96 / 72));

  const maxHeight = PAGE_HEIGHT_PX * maxPages;
  const overflowPx = Math.max(0, contentPx - maxHeight);

  return {
    pages: contentPx / PAGE_HEIGHT_PX,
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
