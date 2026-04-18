#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import ejs from "ejs";
import { paths } from "./lib/paths.mjs";
import { resolveResume } from "./lib/load-content.mjs";

export async function renderResumeHtml({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  cssHref,
  inlineCss = false,
} = {}) {
  const resume = await resolveResume({ profilePath, masterPath, selectionsPath });
  const template = await fs.readFile(paths.templateHtml, "utf8");
  const html = ejs.render(template, {
    ...resume,
    cssHref: cssHref ?? path.relative(path.dirname(paths.templateHtml), paths.templateCss),
  }, { filename: paths.templateHtml });
  if (!inlineCss) return html;
  const css = await fs.readFile(paths.templateCss, "utf8");
  return html.replace(/<link rel="stylesheet"[^>]*>/, `<style>${css}</style>`);
}

// CLI: bun run render [selections.yaml] [--out path]
if (import.meta.main) {
  const args = process.argv.slice(2);
  const outFlag = args.indexOf("--out");
  const out = outFlag >= 0 ? args[outFlag + 1] : null;
  const selectionsPath = args.find((a, i) => !a.startsWith("--") && i !== outFlag + 1);

  const html = await renderResumeHtml({
    selectionsPath,
    cssHref: out ? path.relative(path.dirname(path.resolve(out)), paths.templateCss) : undefined,
    inlineCss: Boolean(out),
  });

  if (out) {
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, html);
    console.log(`Wrote ${out}`);
  } else {
    process.stdout.write(html);
  }
}
