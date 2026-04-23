#!/usr/bin/env bun
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { paths } from "./lib/paths.mjs";
import { resolveResume } from "./lib/load-content.mjs";

const execFileAsync = promisify(execFile);

export async function renderTypstPdf({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  pageHeight,
} = {}) {
  const data = await resolveResume({ profilePath, masterPath, selectionsPath });

  const templateName = data.template || "default";
  const templateTyp = path.join(paths.templates, templateName, "resume.typ");
  const templateFonts = path.join(paths.templates, templateName, "fonts");

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-typst-"));
  const dataPath = path.join(tmpDir, "data.json");
  const outPath = path.join(tmpDir, "resume.pdf");

  try {
    await fs.writeFile(dataPath, JSON.stringify(data));

    const args = [
      "compile",
      templateTyp,
      outPath,
      "--root",
      "/",
      "--font-path",
      templateFonts,
      "--input",
      `data=${dataPath}`,
    ];

    if (pageHeight) {
      args.push("--input", `pageHeight=${pageHeight}`);
    }

    await execFileAsync("typst", args);
    return Buffer.from(await fs.readFile(outPath));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const outFlag = args.indexOf("--out");
  const out = outFlag >= 0 ? args[outFlag + 1] : "resume.pdf";
  const selectionsPath = args.find((a, i) => !a.startsWith("--") && i !== outFlag + 1);

  const pdf = await renderTypstPdf({ selectionsPath });
  await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await fs.writeFile(out, pdf);
  console.log(`Wrote ${out} (${pdf.byteLength} bytes)`);
}
