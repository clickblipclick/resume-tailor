# Typst-Only Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the HTML/CSS/WeasyPrint pipeline and make Typst the sole render/measure/export path.

**Architecture:** Delete HTML-specific scripts, rename Typst scripts to become the primary ones, update all references (package.json, paths.mjs, tests, skills). No new functionality — pure removal and rename.

**Tech Stack:** Bun, Typst, pdf-lib, js-yaml

---

### Task 1: Rename template directory

**Files:**

- Rename: `templates/typst-default/` → `templates/default/`
- Delete: `templates/default/resume.html.ejs`, `templates/default/resume.css` (the old HTML template)

- [ ] **Step 1: Delete old HTML template directory and rename Typst template**

```bash
rm templates/default/resume.html.ejs templates/default/resume.css
rmdir templates/default
mv templates/typst-default templates/default
```

- [ ] **Step 2: Verify the renamed directory has the expected files**

Run: `ls templates/default/`
Expected: `fonts/` directory and `resume.typ`

- [ ] **Step 3: Update the template path in render-typst.mjs**

In `scripts/render-typst.mjs`, change lines 12-13 from:

```js
const TEMPLATE_PATH = path.join(paths.root, "templates", "typst-default", "resume.typ");
const FONT_PATH = path.join(paths.root, "templates", "typst-default", "fonts");
```

to:

```js
const TEMPLATE_PATH = path.join(paths.root, "templates", "default", "resume.typ");
const FONT_PATH = path.join(paths.root, "templates", "default", "fonts");
```

- [ ] **Step 4: Run Typst tests to verify nothing broke**

Run: `bun test tests/render-typst.test.mjs tests/measure-typst.test.mjs`
Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add -A templates/ scripts/render-typst.mjs
git commit -m "Rename typst-default template to default, remove HTML template"
```

---

### Task 2: Delete HTML pipeline scripts

**Files:**

- Delete: `scripts/render.mjs`
- Delete: `scripts/export-pdf.mjs`
- Delete: `scripts/measure.mjs`
- Delete: `scripts/preview.mjs`
- Delete: `scripts/lib/measure-weasyprint.py`

- [ ] **Step 1: Delete the HTML pipeline files**

```bash
rm scripts/render.mjs scripts/export-pdf.mjs scripts/measure.mjs scripts/preview.mjs scripts/lib/measure-weasyprint.py
```

- [ ] **Step 2: Delete HTML-only tests**

```bash
rm tests/render.test.mjs tests/export.test.mjs tests/measure.test.mjs
```

- [ ] **Step 3: Commit**

```bash
git add -A scripts/ tests/
git commit -m "Remove HTML/CSS/WeasyPrint pipeline scripts and tests"
```

---

### Task 3: Rename Typst scripts to primary names

**Files:**

- Rename: `scripts/render-typst.mjs` → `scripts/render.mjs`
- Rename: `scripts/export-typst.mjs` → `scripts/export.mjs`
- Rename: `scripts/measure-typst.mjs` → `scripts/measure.mjs`
- Rename: `tests/render-typst.test.mjs` → `tests/render.test.mjs`
- Rename: `tests/measure-typst.test.mjs` → `tests/measure.test.mjs`

- [ ] **Step 1: Rename the scripts**

```bash
mv scripts/render-typst.mjs scripts/render.mjs
mv scripts/export-typst.mjs scripts/export.mjs
mv scripts/measure-typst.mjs scripts/measure.mjs
```

- [ ] **Step 2: Update import in export.mjs**

In `scripts/export.mjs` (formerly `export-typst.mjs`), change line 4 from:

```js
import { renderTypstPdf } from "./render-typst.mjs";
```

to:

```js
import { renderTypstPdf } from "./render.mjs";
```

- [ ] **Step 3: Update import in measure.mjs**

In `scripts/measure.mjs` (formerly `measure-typst.mjs`), change line 4 from:

```js
import { renderTypstPdf } from "./render-typst.mjs";
```

to:

```js
import { renderTypstPdf } from "./render.mjs";
```

- [ ] **Step 4: Rename the test files**

```bash
mv tests/render-typst.test.mjs tests/render.test.mjs
mv tests/measure-typst.test.mjs tests/measure.test.mjs
```

- [ ] **Step 5: Update test imports**

In `tests/render.test.mjs`, change line 2 from:

```js
import { renderTypstPdf } from "../scripts/render-typst.mjs";
```

to:

```js
import { renderTypstPdf } from "../scripts/render.mjs";
```

In `tests/measure.test.mjs`, change line 3 from:

```js
import { measureTypst } from "../scripts/measure-typst.mjs";
```

to:

```js
import { measureTypst } from "../scripts/measure.mjs";
```

- [ ] **Step 6: Run all tests**

Run: `bun test`
Expected: All tests pass (render, measure, load-content).

- [ ] **Step 7: Commit**

```bash
git add -A scripts/ tests/
git commit -m "Rename Typst scripts to primary names"
```

---

### Task 4: Update package.json

**Files:**

- Modify: `package.json`

- [ ] **Step 1: Replace scripts section and remove ejs dependency**

Replace the `scripts` section with:

```json
"scripts": {
  "render":  "bun run scripts/render.mjs",
  "export":  "bun run scripts/export.mjs",
  "measure": "bun run scripts/measure.mjs",
  "tailor":  "bun run scripts/tailor.mjs",
  "ingest":  "bun run scripts/ingest.mjs",
  "setup":   "bun run scripts/setup.mjs",
  "test":    "bun test"
}
```

Remove `"ejs"` and `"chokidar"` from dependencies:

```json
"dependencies": {
  "js-yaml": "^4.1.0",
  "pdf-lib": "^1.17.1",
  "pdf-parse": "^1.1.1"
}
```

- [ ] **Step 2: Remove ejs and chokidar from node_modules**

Run: `bun install`
Expected: lockfile updates, ejs and chokidar removed.

- [ ] **Step 3: Run tests to verify**

Run: `bun test`
Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add package.json bun.lockb
git commit -m "Remove preview, ejs, chokidar; consolidate script entries"
```

---

### Task 5: Clean up paths.mjs

**Files:**

- Modify: `scripts/lib/paths.mjs`

- [ ] **Step 1: Remove HTML-specific path entries**

Replace the full content of `scripts/lib/paths.mjs` with:

```js
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, "..", "..");

export const paths = {
  root: repoRoot,
  content: path.join(repoRoot, "content"),
  templates: path.join(repoRoot, "templates"),
  jobs: path.join(repoRoot, "jobs"),
  inbox: path.join(repoRoot, "inbox"),
  master: path.join(repoRoot, "content", "master.yaml"),
  profile: path.join(repoRoot, "content", "profile.yaml"),
  templateTyp: path.join(repoRoot, "templates", "default", "resume.typ"),
  templateFonts: path.join(repoRoot, "templates", "default", "fonts"),
};
```

This removes `templateHtml`, `templateCss`, and the `templatePaths()` function. It adds `templateTyp` and `templateFonts` entries.

- [ ] **Step 2: Update render.mjs to use paths instead of hardcoded paths**

In `scripts/render.mjs`, replace lines 12-13:

```js
const TEMPLATE_PATH = path.join(paths.root, "templates", "default", "resume.typ");
const FONT_PATH = path.join(paths.root, "templates", "default", "fonts");
```

with:

```js
const TEMPLATE_PATH = paths.templateTyp;
const FONT_PATH = paths.templateFonts;
```

Also remove the unused `path` import from `node:path` at the top of `render.mjs` if it's no longer needed. Check: `path` is still used for `path.join(os.tmpdir(), ...)` and `path.dirname(path.resolve(out))`, so keep it.

- [ ] **Step 3: Run tests**

Run: `bun test`
Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add scripts/lib/paths.mjs scripts/render.mjs
git commit -m "Clean up paths.mjs: remove HTML paths, add Typst paths"
```

---

### Task 6: Update Claude skills

**Files:**

- Modify: `.claude/skills/tailor-resume/SKILL.md`

- [ ] **Step 1: Update tailor-resume skill**

In `.claude/skills/tailor-resume/SKILL.md`, replace the render + measure commands in section 3 (lines 63-67):

```
bun run render --out jobs/<slug>/resume.html <path-to-selections.yaml>
bun run measure <path-to-selections.yaml>
```

with:

```
bun run measure <path-to-selections.yaml>
```

The HTML render step is no longer needed — measure calls render internally.

Replace the export command in section 5 (line 83):

```
bun run export --out jobs/<slug>/resume.pdf <path-to-selections.yaml>
```

with:

```
bun run export <path-to-selections.yaml> --out jobs/<slug>/resume.pdf
```

Also remove the reference to "adjust the template/CSS" in the iteration cap text (line 79) — replace with "adjust the template".

- [ ] **Step 2: Commit**

```bash
git add .claude/skills/tailor-resume/SKILL.md
git commit -m "Update tailor-resume skill for Typst-only pipeline"
```

---

### Task 7: Rename job output files

**Files:**

- Rename: `jobs/2026-04-20-superhuman-fullstack/resume-typst.pdf` → `jobs/2026-04-20-superhuman-fullstack/resume.pdf`

- [ ] **Step 1: Rename the typst PDF and remove HTML artifacts**

```bash
cd jobs/2026-04-20-superhuman-fullstack
# Remove old HTML-pipeline PDF if it exists
rm -f resume.pdf resume.html
# Rename typst PDF to primary name
mv resume-typst.pdf resume.pdf
cd ../..
```

- [ ] **Step 2: Commit**

```bash
git add jobs/
git commit -m "Rename resume-typst.pdf to resume.pdf in job folders"
```

---

### Task 8: Final verification

- [ ] **Step 1: Run full test suite**

Run: `bun test`
Expected: All tests pass (render.test.mjs, measure.test.mjs, load-content.test.mjs).

- [ ] **Step 2: Run a full render + measure + export cycle**

```bash
bun run measure jobs/2026-04-20-superhuman-fullstack/selections.yaml
bun run export jobs/2026-04-20-superhuman-fullstack/selections.yaml --out jobs/2026-04-20-superhuman-fullstack/resume.pdf
```

Expected: measure reports page count, export writes a PDF.

- [ ] **Step 3: Verify no stale references remain**

Run: `grep -r "typst-default\|render-typst\|export-typst\|measure-typst\|export-pdf\|weasyprint\|preview\.mjs\|ejs" scripts/ tests/ .claude/skills/ package.json`
Expected: No matches.

- [ ] **Step 4: Verify deleted files are gone**

Run: `ls scripts/render-typst.mjs scripts/export-typst.mjs scripts/measure-typst.mjs scripts/export-pdf.mjs scripts/preview.mjs scripts/lib/measure-weasyprint.py templates/typst-default/ 2>&1`
Expected: All "No such file or directory".
