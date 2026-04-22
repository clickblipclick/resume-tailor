#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import { paths } from "./lib/paths.mjs";

function slugify(s) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

async function main() {
  const args = process.argv.slice(2);
  const jdFile = args.find((a) => !a.startsWith("--"));
  const slugFlag = args.indexOf("--slug");
  const slug = slugFlag >= 0 ? args[slugFlag + 1] : null;

  if (!jdFile) {
    console.error("Usage: bun run tailor <path-or-url> [--slug company-role]");
    process.exit(1);
  }
  let jdText;
  if (/^https?:\/\//i.test(jdFile)) {
    const res = await fetch(jdFile);
    if (!res.ok) {
      console.error(`Failed to fetch ${jdFile}: ${res.status} ${res.statusText}`);
      process.exit(1);
    }
    jdText = await res.text();
  } else {
    jdText = await fs.readFile(jdFile, "utf8");
  }

  let finalSlug = slug;
  if (!finalSlug) {
    const firstLine = jdText.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "job";
    finalSlug = slugify(firstLine);
  }
  const jobDir = path.join(paths.jobs, `${todayIso()}-${finalSlug}`);
  await fs.mkdir(jobDir, { recursive: true });
  await fs.writeFile(path.join(jobDir, "job.md"), jdText);
  await fs.writeFile(
    path.join(jobDir, "selections.yaml"),
    "# Filled in by Claude via tailor-resume skill\nrole_order: []\nbullets: {}\nskills_include: []\n",
  );
  console.log(`Scaffolded ${jobDir}`);
  console.log(`Next: invoke the tailor-resume Claude skill to propose selections.`);
}

await main();
