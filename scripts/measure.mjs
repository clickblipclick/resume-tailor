#!/usr/bin/env bun
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import yaml from "js-yaml";
import { renderResumeHtml } from "./render.mjs";
import { paths, templatePaths } from "./lib/paths.mjs";

const here = path.dirname(new URL(import.meta.url).pathname);
const MEASURE_PY = path.join(here, "lib", "measure-weasyprint.py");

function runMeasure(htmlPath, maxPages) {
  return new Promise((resolve, reject) => {
    const proc = spawn(MEASURE_PY, [htmlPath, "--max-pages", String(maxPages)], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`measure-weasyprint.py exit ${code}: ${stderr}`));
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(new Error(`Failed to parse measure output: ${stdout}`));
      }
    });
  });
}

export async function measureHtml(html, { maxPages = 1 } = {}) {
  const offlineHtml = html
    .replace(/<link[^>]+fonts\.googleapis\.com[^>]*>/g, "")
    .replace(/<link[^>]+fonts\.gstatic\.com[^>]*>/g, "");
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-measure-"));
  const htmlPath = path.join(tmpDir, "measure.html");
  try {
    await fs.writeFile(htmlPath, offlineHtml);
    return await runMeasure(htmlPath, maxPages);
  } finally {
    await fs.rm(tmpDir, { recursive: true });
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
  let maxPages = 1;
  const selectionsPath = args.find((a) => !a.startsWith("--"));
  if (selectionsPath) {
    const sel = yaml.load(await fs.readFile(selectionsPath, "utf8"));
    if (sel?.max_pages) maxPages = sel.max_pages;
  }
  const result = await measureHtml(html, { maxPages });
  console.log(JSON.stringify(result, null, 2));
}
