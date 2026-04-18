#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import ejs from "ejs";
import { paths, templatePaths } from "./lib/paths.mjs";
import { resolveResume } from "./lib/load-content.mjs";

async function resolveTemplatePaths(templateName) {
  const tp = templatePaths(templateName);
  await fs.access(tp.dir);
  return tp;
}

export async function renderResumeHtml({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  template,
  cssHref,
  inlineCss = false,
} = {}) {
  const resume = await resolveResume({ profilePath, masterPath, selectionsPath });
  const tplName = template ?? resume.template ?? "default";
  const tp = await resolveTemplatePaths(tplName);
  const tplSource = await fs.readFile(tp.html, "utf8");
  const html = ejs.render(tplSource, {
    ...resume,
    cssHref: cssHref ?? path.relative(path.dirname(tp.html), tp.css),
  }, { filename: tp.html });
  if (!inlineCss) return html;
  const css = await fs.readFile(tp.css, "utf8");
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
