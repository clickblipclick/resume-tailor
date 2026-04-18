#!/usr/bin/env bun
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { renderResumeHtml } from "./render.mjs";
import { paths } from "./lib/paths.mjs";

// Letter @ 96dpi minus 0.5in margins top/bottom = (11 - 1) * 96 = 960px of usable height.
const PAGE_HEIGHT_PX = 960;
const LINE_HEIGHT_PX = 18; // approximate; used only for readable overflow_lines

export async function measureHtml(html, { cssPath = paths.templateCss } = {}) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    if (cssPath) {
      const css = await fs.readFile(cssPath, "utf8");
      await page.addStyleTag({ content: css });
    }
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    const contentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const overflow_px = Math.max(0, contentHeight - PAGE_HEIGHT_PX);
    return {
      pages: contentHeight / PAGE_HEIGHT_PX,
      content_px: contentHeight,
      page_px: PAGE_HEIGHT_PX,
      overflow_px,
      overflow_lines: Math.ceil(overflow_px / LINE_HEIGHT_PX),
    };
  } finally {
    await browser.close();
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const htmlFlag = args.indexOf("--html");
  let html;
  if (htmlFlag >= 0) {
    html = await fs.readFile(args[htmlFlag + 1], "utf8");
  } else {
    const selectionsPath = args.find((a) => !a.startsWith("--"));
    html = await renderResumeHtml({ selectionsPath });
  }
  const result = await measureHtml(html);
  console.log(JSON.stringify(result, null, 2));
}
