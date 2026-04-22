#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import pdfParse from "pdf-parse";
import { paths } from "./lib/paths.mjs";

async function extractFile(srcPath) {
  const ext = path.extname(srcPath).toLowerCase();
  if (ext === ".pdf") {
    const buf = await fs.readFile(srcPath);
    const parsed = await pdfParse(buf);
    return parsed.text;
  }
  if ([".md", ".txt"].includes(ext)) {
    return await fs.readFile(srcPath, "utf8");
  }
  return null;
}

async function main() {
  const inboxExists = await fs.stat(paths.inbox).catch(() => null);
  if (!inboxExists) {
    console.error(`No inbox/ directory. Create it and drop PDFs/markdown there, then re-run.`);
    process.exit(1);
  }
  const extractedDir = path.join(paths.inbox, ".extracted");
  await fs.mkdir(extractedDir, { recursive: true });

  const entries = await fs.readdir(paths.inbox, { withFileTypes: true });
  const report = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const src = path.join(paths.inbox, entry.name);
    const text = await extractFile(src);
    if (text == null) {
      report.push(`SKIP  ${entry.name} (unsupported)`);
      continue;
    }
    const outName = `${entry.name}.txt`;
    await fs.writeFile(path.join(extractedDir, outName), text);
    report.push(`OK    ${entry.name} → .extracted/${outName}`);
  }
  console.log(report.join("\n"));
  console.log(
    `\nExtraction complete. Invoke the ingest-resume-history Claude skill to reconcile into content/master.yaml.`,
  );
}

await main();
