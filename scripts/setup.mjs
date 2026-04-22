#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import { paths } from "./lib/paths.mjs";

async function copyIfMissing(src, dest) {
  const exists = await fs.stat(dest).catch(() => null);
  if (exists) {
    console.log(`SKIP  ${path.relative(paths.root, dest)} already exists`);
    return;
  }
  await fs.copyFile(src, dest);
  console.log(`OK    ${path.relative(paths.root, dest)}`);
}

await fs.mkdir(paths.content, { recursive: true });
await copyIfMissing(
  path.join(paths.content, "profile.example.yaml"),
  path.join(paths.content, "profile.yaml"),
);
await copyIfMissing(
  path.join(paths.content, "master.example.yaml"),
  path.join(paths.content, "master.yaml"),
);
await fs.mkdir(paths.inbox, { recursive: true });
await fs.mkdir(path.join(paths.jobs, "archive"), { recursive: true });
console.log(`\nReady. Next steps:
  1. Edit content/profile.yaml and content/master.yaml with your details,
     OR drop PDFs/markdown into inbox/ and run: bun run ingest
  2. Run: bun run preview    # to see your resume render live
  3. To tailor for a job:    bun run tailor path/to/jd.txt
     then invoke the tailor-resume Claude skill.`);
