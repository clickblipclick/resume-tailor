# WeasyPrint PDF Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Playwright/Chromium PDF generation with WeasyPrint for proper text primitives, clean copy-paste, and machine-readability.

**Architecture:** Keep the EJS→HTML render pipeline untouched. Replace the last-mile PDF generation in `export-pdf.mjs` and measurement in `measure.mjs` with WeasyPrint subprocess calls. A small Python helper handles fractional page measurement via the WeasyPrint Python API.

**Tech Stack:** Bun, WeasyPrint CLI (`brew install weasyprint`), Python 3 (system), WeasyPrint Python API

---

### Task 1: Verify WeasyPrint is installed

**Files:** None

- [ ] **Step 1: Verify weasyprint CLI is available**

Run:

```bash
weasyprint --version
```

Expected: A version string like `WeasyPrint version 63.1`

If not installed, run:

```bash
brew install weasyprint
```

- [ ] **Step 2: Verify Python weasyprint module is importable**

Run:

```bash
python3 -c "import weasyprint; print(weasyprint.__version__)"
```

Expected: Same version number. If this fails, run:

```bash
pip3 install weasyprint
```

---

### Task 2: CSS compatibility — remove subgrid and unsupported properties

**Files:**

- Modify: `templates/default/resume.css:51-56`

WeasyPrint does not support `subgrid`. The current CSS uses `grid-template-columns: subgrid` on `.grid > section` and relies on the 6-column parent grid for alignment. Replace with explicit column definitions that achieve the same layout.

WeasyPrint also ignores `text-wrap: pretty` and `font-size-adjust: 100%` — these are harmless (silently ignored), so leave them.

- [ ] **Step 1: Write a test that renders HTML through WeasyPrint and produces a valid PDF**

Create `tests/export-weasyprint.test.mjs`:

```js
import { describe, test, expect } from "bun:test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { renderResumeHtml } from "../scripts/render.mjs";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

function runWeasyprint(htmlPath, pdfPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn("weasyprint", [htmlPath, pdfPath], { stdio: "pipe" });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`weasyprint exit ${code}: ${stderr}`)),
    );
  });
}

describe("WeasyPrint CSS compatibility", () => {
  test("renders minimal resume to a valid PDF without errors", async () => {
    const html = await renderResumeHtml({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
      inlineCss: true,
    });

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "wp-test-"));
    const htmlPath = path.join(tmpDir, "test.html");
    const pdfPath = path.join(tmpDir, "test.pdf");

    try {
      await fs.writeFile(htmlPath, html);
      await runWeasyprint(htmlPath, pdfPath);
      const pdfBytes = await fs.readFile(pdfPath);
      expect(pdfBytes.byteLength).toBeGreaterThan(1000);
      const header = new TextDecoder("latin1").decode(pdfBytes.slice(0, 5));
      expect(header).toBe("%PDF-");
    } finally {
      await fs.rm(tmpDir, { recursive: true });
    }
  }, 30000);
});
```

- [ ] **Step 2: Run the test to see if it passes or fails**

Run:

```bash
bun test tests/export-weasyprint.test.mjs
```

If it passes with no WeasyPrint warnings about unsupported CSS, skip the CSS modification steps below. If it fails or shows warnings about `subgrid`, proceed to Step 3.

- [ ] **Step 3: Replace subgrid with explicit columns**

In `templates/default/resume.css`, replace the subgrid rule:

```css
.grid > section {
  display: grid;
  grid-column: 1 / 7;
  grid-template-columns: subgrid;
  break-inside: avoid;
}
```

With:

```css
.grid > section {
  display: grid;
  grid-column: 1 / 7;
  grid-template-columns: repeat(6, 1fr);
  gap: var(--baseline);
  break-inside: avoid;
}
```

- [ ] **Step 4: Run the test again**

Run:

```bash
bun test tests/export-weasyprint.test.mjs
```

Expected: PASS — a valid PDF is produced.

- [ ] **Step 5: Visual check in preview**

Run:

```bash
bun run preview
```

Open `http://localhost:4173` and verify the layout still looks correct in the browser. The subgrid replacement should produce identical visual output since sections already span all 6 columns.

- [ ] **Step 6: Commit**

```bash
git add templates/default/resume.css tests/export-weasyprint.test.mjs
git commit -m "Add WeasyPrint CSS compatibility and render test"
```

---

### Task 3: Replace export-pdf.mjs with WeasyPrint subprocess

**Files:**

- Modify: `scripts/export-pdf.mjs` (full rewrite)
- Modify: `tests/export.test.mjs` (no changes needed — same interface)

- [ ] **Step 1: Rewrite export-pdf.mjs**

Replace the entire contents of `scripts/export-pdf.mjs` with:

```js
#!/usr/bin/env bun
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { renderResumeHtml } from "./render.mjs";

function runWeasyprint(htmlPath, pdfPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn("weasyprint", [htmlPath, pdfPath], { stdio: "pipe" });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d));
    proc.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`weasyprint exit ${code}: ${stderr}`)),
    );
  });
}

async function htmlToPdf(html) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-export-"));
  const htmlPath = path.join(tmpDir, "resume.html");
  const pdfPath = path.join(tmpDir, "resume.pdf");
  try {
    await fs.writeFile(htmlPath, html);
    await runWeasyprint(htmlPath, pdfPath);
    return await fs.readFile(pdfPath);
  } finally {
    await fs.rm(tmpDir, { recursive: true });
  }
}

export async function exportPdfBuffer({ profilePath, masterPath, selectionsPath, template } = {}) {
  const html = await renderResumeHtml({
    profilePath,
    masterPath,
    selectionsPath,
    template,
    inlineCss: true,
  });
  return await htmlToPdf(html);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const outFlag = args.indexOf("--out");
  const out = outFlag >= 0 ? args[outFlag + 1] : "resume.pdf";
  const selectionsPath = args.find((a, i) => !a.startsWith("--") && i !== outFlag + 1);

  const pdf = await exportPdfBuffer({ selectionsPath });
  await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await fs.writeFile(out, pdf);
  console.log(`Wrote ${out} (${pdf.byteLength} bytes)`);
}
```

- [ ] **Step 2: Run the existing export test**

Run:

```bash
bun test tests/export.test.mjs
```

Expected: PASS — `exportPdfBuffer` still returns a valid PDF buffer > 1000 bytes with no `selections.yaml` embedded.

- [ ] **Step 3: Run the WeasyPrint CSS test too**

Run:

```bash
bun test tests/export-weasyprint.test.mjs
```

Expected: PASS

- [ ] **Step 4: Manual test — export a real resume**

Run:

```bash
bun run export -- --out /tmp/test-weasy.pdf
```

Open `/tmp/test-weasy.pdf` and verify:

1. Layout looks correct
2. Text selects and copies cleanly
3. Links are clickable

- [ ] **Step 5: Commit**

```bash
git add scripts/export-pdf.mjs
git commit -m "Replace Playwright with WeasyPrint for PDF export"
```

---

### Task 4: Create Python measurement helper

**Files:**

- Create: `scripts/lib/measure-weasyprint.py`

- [ ] **Step 1: Write the Python measurement script**

Create `scripts/lib/measure-weasyprint.py`:

```python
#!/usr/bin/env python3
"""Measure a resume HTML file using WeasyPrint and report fractional page count."""
import argparse
import json
import sys

from weasyprint import HTML
from weasyprint.css.sizes import LENGTHS_TO_PIXELS


def measure(html_path, max_pages=1):
    doc = HTML(filename=html_path).render()
    page_count = len(doc.pages)

    if page_count == 0:
        print(json.dumps({"pages": 0, "max_pages": max_pages}))
        return

    total_height = sum(page.height for page in doc.pages)
    single_page_height = doc.pages[0].height
    fractional_pages = total_height / single_page_height if single_page_height > 0 else 0

    print(json.dumps({"pages": round(fractional_pages, 4), "max_pages": max_pages}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("html_file")
    parser.add_argument("--max-pages", type=int, default=1)
    args = parser.parse_args()
    measure(args.html_file, args.max_pages)
```

- [ ] **Step 2: Test the Python script directly**

Run:

```bash
echo '<!doctype html><html><head><style>@page{size:Letter;margin:0.5in}</style></head><body><p>Hello</p></body></html>' > /tmp/test-measure.html
python3 scripts/lib/measure-weasyprint.py /tmp/test-measure.html
```

Expected: JSON like `{"pages": 1.0, "max_pages": 1}` (exactly 1 page or less for a single paragraph)

- [ ] **Step 3: Test with overflowing content**

Run:

```bash
python3 -c "lines = ''.join(f'<p>Line {i}</p>' for i in range(300)); print(f'<!doctype html><html><head><style>@page{{size:Letter;margin:0.5in}} body{{font:12pt sans-serif;margin:0}}</style></head><body>{lines}</body></html>')" > /tmp/test-measure-long.html
python3 scripts/lib/measure-weasyprint.py /tmp/test-measure-long.html
```

Expected: JSON like `{"pages": 3.45, "max_pages": 1}` — pages > 1

- [ ] **Step 4: Commit**

```bash
git add scripts/lib/measure-weasyprint.py
git commit -m "Add Python WeasyPrint measurement helper"
```

---

### Task 5: Replace measure.mjs with WeasyPrint subprocess

**Files:**

- Modify: `scripts/measure.mjs` (full rewrite)
- Modify: `tests/measure.test.mjs`

- [ ] **Step 1: Update the measure test for new return shape**

Replace the contents of `tests/measure.test.mjs` with:

```js
import { describe, test, expect } from "bun:test";
import { measureHtml } from "../scripts/measure.mjs";

const short = `<!doctype html><html><head><style>@page{size:Letter;margin:0.5in} body{font:12pt sans-serif}</style></head><body><p>Hello</p></body></html>`;

const long = `<!doctype html><html><head><style>@page{size:Letter;margin:0.5in} body{font:12pt sans-serif;margin:0}</style></head><body>${Array.from(
  { length: 300 },
  (_, i) => `<p>Line ${i}</p>`,
).join("")}</body></html>`;

describe("measureHtml", () => {
  test("short page reports <= 1 page", async () => {
    const r = await measureHtml(short);
    expect(r.pages).toBeLessThanOrEqual(1);
    expect(r.max_pages).toBe(1);
  });

  test("long page reports > 1 page", async () => {
    const r = await measureHtml(long);
    expect(r.pages).toBeGreaterThan(1);
    expect(r.max_pages).toBe(1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
bun test tests/measure.test.mjs
```

Expected: FAIL — `measure.mjs` still uses Playwright and returns the old shape.

- [ ] **Step 3: Rewrite measure.mjs**

Replace the entire contents of `scripts/measure.mjs` with:

```js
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
    const args = [MEASURE_PY, htmlPath, "--max-pages", String(maxPages)];
    const proc = spawn("python3", args, { stdio: ["ignore", "pipe", "pipe"] });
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
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-measure-"));
  const htmlPath = path.join(tmpDir, "measure.html");
  try {
    await fs.writeFile(htmlPath, html);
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
```

- [ ] **Step 4: Run the tests**

Run:

```bash
bun test tests/measure.test.mjs
```

Expected: PASS — both short and long tests pass with the new shape.

- [ ] **Step 5: Commit**

```bash
git add scripts/measure.mjs tests/measure.test.mjs
git commit -m "Replace Playwright with WeasyPrint for page measurement"
```

---

### Task 6: Remove Playwright dependency and clean up

**Files:**

- Modify: `package.json`
- Delete: `tests/export-weasyprint.test.mjs` (fold into existing export test)

- [ ] **Step 1: Remove playwright from package.json**

In `package.json`, remove the `"playwright"` line from `dependencies`:

```json
"dependencies": {
    "ejs": "^3.1.10",
    "js-yaml": "^4.1.0",
    "pdf-lib": "^1.17.1",
    "pdf-parse": "^1.1.1",
    "chokidar": "^3.6.0"
}
```

- [ ] **Step 2: Remove the standalone WeasyPrint CSS test**

Delete `tests/export-weasyprint.test.mjs` — its purpose (verifying WeasyPrint can render the template) is now covered by `tests/export.test.mjs`.

- [ ] **Step 3: Run bun install to update lockfile**

Run:

```bash
bun install
```

Expected: Lockfile updates, Playwright is no longer installed.

- [ ] **Step 4: Run all tests**

Run:

```bash
bun test
```

Expected: All tests pass. No imports of `playwright` remain.

- [ ] **Step 5: Verify no Playwright references remain**

Run:

```bash
grep -r "playwright\|chromium" scripts/ tests/ --include="*.mjs" --include="*.js"
```

Expected: No output.

- [ ] **Step 6: Commit**

```bash
git add package.json bun.lock tests/
git commit -m "Remove Playwright dependency"
```

---

### Task 7: End-to-end validation

**Files:** None — manual testing only.

- [ ] **Step 1: Export a real resume PDF**

Run (using an existing job slug if available, or the minimal fixtures):

```bash
bun run export -- --out /tmp/weasyprint-final.pdf
```

- [ ] **Step 2: Verify PDF quality**

Open `/tmp/weasyprint-final.pdf` and check:

1. Layout matches the browser preview (`bun run preview`)
2. All text selects and copies cleanly (no garbled characters)
3. Links are clickable
4. Font rendering looks good

- [ ] **Step 3: Verify measurement**

Run:

```bash
bun run measure
```

Expected: JSON output with `pages` as a fractional number and `max_pages`.

- [ ] **Step 4: Run full test suite one final time**

Run:

```bash
bun test
```

Expected: All tests pass.
