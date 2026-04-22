# Typst Parallel Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Typst-based PDF export that produces ATS-parseable resumes, running parallel to the existing HTML/Playwright pipeline.

**Architecture:** Shared data resolution (`load-content.mjs`) feeds JSON to a Typst template compiled via the `typst` CLI. Measure uses a tall-page compilation pass to determine true content height.

**Tech Stack:** Typst CLI, Bun, pdf-lib (already installed), Inter font (bundled)

---

## File Structure

```
templates/typst-default/
  resume.typ                  # Typst template matching HTML default layout
  fonts/
    Inter-Regular.ttf         # Bundled Inter font
    Inter-Italic.ttf
    Inter-SemiBold.ttf
    OFL.txt                   # SIL Open Font License
scripts/
  render-typst.mjs            # Resolve data → JSON → typst compile → PDF buffer
  measure-typst.mjs           # Two-pass measure → JSON metrics
  export-typst.mjs            # CLI wrapper writing PDF to disk
tests/
  render-typst.test.mjs       # Tests for Typst render
  measure-typst.test.mjs      # Tests for Typst measure
```

---

### Task 1: Install Typst and Bundle Inter Font

**Files:**

- Create: `templates/typst-default/fonts/OFL.txt`
- Create: `templates/typst-default/fonts/` (Inter .ttf files)

- [ ] **Step 1: Install Typst**

Run: `brew install typst`
Expected: `typst --version` prints a version string.

- [ ] **Step 2: Download Inter font files**

Run:

```bash
mkdir -p templates/typst-default/fonts
curl -L "https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip" -o /tmp/inter.zip
unzip -o /tmp/inter.zip -d /tmp/inter
cp /tmp/inter/Inter-Desktop/Inter-Regular.otf templates/typst-default/fonts/
cp /tmp/inter/Inter-Desktop/Inter-Italic.otf templates/typst-default/fonts/
cp /tmp/inter/Inter-Desktop/Inter-SemiBold.otf templates/typst-default/fonts/
```

Note: Typst supports OTF natively. Use `.otf` files from the Inter Desktop package.

- [ ] **Step 3: Add OFL license**

Create `templates/typst-default/fonts/OFL.txt` with content from https://github.com/rsms/inter/blob/master/LICENSE.txt

- [ ] **Step 4: Verify Typst can see the fonts**

Run: `typst fonts --font-path templates/typst-default/fonts/ | grep -i inter`
Expected: Shows "Inter" in the font list.

- [ ] **Step 5: Commit**

```bash
git add templates/typst-default/fonts/
git commit -m "Add Inter font bundle for Typst template"
```

---

### Task 2: Create the Typst Template

**Files:**

- Create: `templates/typst-default/resume.typ`

- [ ] **Step 1: Write the Typst template**

Create `templates/typst-default/resume.typ`:

```typst
#let data = json(sys.inputs.data)

#let profile = data.profile
#let roles = data.at("roles", default: ())
#let skill-groups = data.at("skillGroups", default: none)
#let skills = data.at("skills", default: ())
#let education = data.at("education", default: ())
#let recognition = data.at("recognition", default: ())

#set document(title: profile.name + " — Resume")
#set page(paper: "us-letter", margin: 0.5in)
#set text(font: "Inter", size: 9pt, fill: rgb("#261e28"))
#set par(leading: 0.45em)
#show heading: set text(fill: rgb("#261e28"))

// Disable paragraph spacing globally
#set par(spacing: 0pt)

// --- Helper ---
#let section-grid(label, body) = {
  grid(
    columns: (1fr, 5fr),
    column-gutter: 12pt,
    align(right, text(size: 12pt, weight: 600, label)),
    body,
  )
}

#let format-date(d) = {
  if d == none { "" }
  else if lower(str(d)) == "present" { "Present" }
  else {
    let months = ("Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec")
    let parts = str(d).split("-")
    if parts.len() >= 2 {
      let m = int(parts.at(1)) - 1
      months.at(m) + " " + parts.at(0)
    } else { str(d) }
  }
}

// --- Header ---
#grid(
  columns: (1fr, 1fr),
  column-gutter: 12pt,
  {
    text(size: 14pt, weight: 600, profile.name)
    linebreak()
    if "headline" in profile { text(weight: 600, profile.headline) }
    if "location" in profile { linebreak(); profile.location }
  },
  {
    if "phone" in profile {
      [*Phone* #link("tel:" + profile.phone.replace(regex("[^\\d+]"), ""))[#profile.phone]]
      linebreak()
    }
    if "email" in profile {
      [*Email* #link("mailto:" + profile.email)[#profile.email]]
      linebreak()
    }
    if "links" in profile {
      for l in profile.links {
        [*#l.label* #link(l.href)[#l.href.replace(regex("^https?://"), "")]]
        linebreak()
      }
    }
  },
)

#v(12pt)

// --- Summary ---
#if "summary" in profile {
  section-grid("Summary", profile.summary)
  v(12pt)
}

// --- Experience ---
#if roles.len() > 0 {
  section-grid("Experience", {
    for (i, role) in roles.enumerate() {
      if i > 0 { v(12pt) }
      grid(
        columns: (1fr, auto),
        {
          text(size: 10pt)[*#role.company* · #role.title]
        },
        {
          text(size: 10pt, fill: rgb("#5d5161"))[
            #if "location" in role { role.location + " · " }
            #format-date(role.start) – #format-date(role.end)
          ]
        },
      )
      if "bullets" in role and role.bullets.len() > 0 {
        for bullet in role.bullets {
          v(2pt)
          grid(
            columns: (12pt, 1fr),
            align(center, text(size: 5pt, baseline: -2pt, "•")),
            bullet.text,
          )
        }
      }
    }
  })
  v(12pt)
}

// --- Skills ---
#if skill-groups != none and skill-groups.len() > 0 {
  // Balance into two columns
  let left = ()
  let right = ()
  let left-weight = 0
  let right-weight = 0
  for g in skill-groups {
    if left-weight <= right-weight {
      left.push(g)
      left-weight += 1 + g.list.len()
    } else {
      right.push(g)
      right-weight += 1 + g.list.len()
    }
  }

  let render-col(col) = {
    for (i, g) in col.enumerate() {
      if i > 0 { v(12pt) }
      text(weight: 600, g.label)
      linebreak()
      for (j, s) in g.list.enumerate() {
        let name = if "proper" in s and s.proper == false and j > 0 {
          lower(s.name.first()) + s.name.slice(1)
        } else { s.name }
        if j > 0 { ", " }
        name
      }
    }
  }

  section-grid("Skills", {
    grid(
      columns: (1fr, 1fr),
      column-gutter: 12pt,
      render-col(left),
      render-col(right),
    )
  })
  v(12pt)
}

// --- Recognition ---
#if recognition.len() > 0 {
  section-grid("Recognition", {
    for r in recognition {
      [*#r.title*#if "description" in r [ — #r.description]#if "year" in r [, #str(r.year)]]
      linebreak()
    }
  })
  v(12pt)
}

// --- Education ---
#if education.len() > 0 {
  section-grid("Education", {
    for e in education {
      [#e.school — #e.degree#if "year" in e [ · #str(e.year)]]
      linebreak()
    }
  })
}
```

- [ ] **Step 2: Smoke-test the template manually**

Create a temporary JSON data file and compile:

```bash
bun -e "
import { resolveResume } from './scripts/lib/load-content.mjs';
import { paths } from './scripts/lib/paths.mjs';
import fs from 'node:fs';
const data = await resolveResume({
  profilePath: 'tests/fixtures/minimal-profile.yaml',
  masterPath: 'tests/fixtures/minimal-master.yaml',
  selectionsPath: 'tests/fixtures/minimal-selections.yaml',
});
fs.writeFileSync('/tmp/resume-data.json', JSON.stringify(data));
"
typst compile templates/typst-default/resume.typ \
  --font-path templates/typst-default/fonts/ \
  --input data=/tmp/resume-data.json \
  /tmp/test-resume.pdf
open /tmp/test-resume.pdf
```

Expected: A PDF opens showing "Test User" with Acme role and Python skill.

- [ ] **Step 3: Commit**

```bash
git add templates/typst-default/resume.typ
git commit -m "Add Typst resume template matching default HTML layout"
```

---

### Task 3: Create `render-typst.mjs`

**Files:**

- Create: `scripts/render-typst.mjs`

- [ ] **Step 1: Write the failing test**

Create `tests/render-typst.test.mjs`:

```javascript
import { describe, test, expect } from "bun:test";
import { renderTypstPdf } from "../scripts/render-typst.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("renderTypstPdf", () => {
  test("produces a PDF buffer from minimal fixtures", async () => {
    const pdf = await renderTypstPdf({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(pdf).toBeInstanceOf(Buffer);
    expect(pdf.byteLength).toBeGreaterThan(1000);
    // PDF magic bytes
    expect(pdf.slice(0, 5).toString()).toBe("%PDF-");
  }, 15000);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/render-typst.test.mjs`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `scripts/render-typst.mjs`:

```javascript
#!/usr/bin/env bun
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { paths } from "./lib/paths.mjs";
import { resolveResume } from "./lib/load-content.mjs";

const execFileAsync = promisify(execFile);

const TEMPLATE_PATH = path.join(paths.root, "templates", "typst-default", "resume.typ");
const FONT_PATH = path.join(paths.root, "templates", "typst-default", "fonts");

function assertTypstInstalled() {
  try {
    const { execSync } = await import("node:child_process");
    execSync("which typst", { stdio: "ignore" });
  } catch {
    console.error("Error: typst not found. Install with: brew install typst");
    process.exit(1);
  }
}

export async function renderTypstPdf({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  pageHeight,
} = {}) {
  const data = await resolveResume({ profilePath, masterPath, selectionsPath });
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "resume-typst-"));
  const dataPath = path.join(tmpDir, "data.json");
  const outPath = path.join(tmpDir, "resume.pdf");

  try {
    await fs.writeFile(dataPath, JSON.stringify(data));

    const args = [
      "compile",
      TEMPLATE_PATH,
      outPath,
      "--font-path", FONT_PATH,
      "--input", `data=${dataPath}`,
    ];

    if (pageHeight) {
      args.push("--input", `pageHeight=${pageHeight}`);
    }

    await execFileAsync("typst", args);
    return await fs.readFile(outPath);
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/render-typst.test.mjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/render-typst.mjs tests/render-typst.test.mjs
git commit -m "Add render-typst script with test"
```

---

### Task 4: Create `measure-typst.mjs`

**Files:**

- Create: `scripts/measure-typst.mjs`
- Modify: `templates/typst-default/resume.typ` (add pageHeight input support)

- [ ] **Step 1: Add `pageHeight` support to the Typst template**

Add this near the top of `templates/typst-default/resume.typ`, replacing the existing `#set page(...)` line:

```typst
#let page-height = if "pageHeight" in sys.inputs {
  eval(sys.inputs.pageHeight)
} else {
  11in - 1in  // Letter minus top+bottom margins
}

#set page(paper: "us-letter", margin: 0.5in, height: auto)
```

Wait — Typst's `page` function doesn't allow both `paper` and `height`. Instead:

```typst
#let use-auto-height = "pageHeight" in sys.inputs and sys.inputs.pageHeight == "auto"

#if use-auto-height {
  set page(width: 8.5in, height: auto, margin: 0.5in)
} else {
  set page(paper: "us-letter", margin: 0.5in)
}
```

Actually, Typst doesn't support conditional `set` rules like that. The correct approach is to use `page` at the top level with a computed height:

Replace the `#set page(...)` line with:

```typst
#let page-height = if "pageHeight" in sys.inputs {
  if sys.inputs.pageHeight == "auto" { auto } else { eval(sys.inputs.pageHeight) }
} else { none }

#set page(
  width: 8.5in,
  height: if page-height != none { page-height } else { 11in },
  margin: 0.5in,
)
```

- [ ] **Step 2: Write the failing test**

Create `tests/measure-typst.test.mjs`:

```javascript
import { describe, test, expect } from "bun:test";
import { measureTypst } from "../scripts/measure-typst.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("measureTypst", () => {
  test("returns measure JSON for minimal fixtures", async () => {
    const result = await measureTypst({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(result).toHaveProperty("pages");
    expect(result).toHaveProperty("max_pages", 1);
    expect(result).toHaveProperty("content_px");
    expect(result).toHaveProperty("page_px", 960);
    expect(result).toHaveProperty("overflow_px");
    expect(result).toHaveProperty("overflow_lines");
    // Minimal fixture should fit on one page
    expect(result.pages).toBeLessThanOrEqual(1);
    expect(result.overflow_px).toBe(0);
  }, 15000);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `bun test tests/measure-typst.test.mjs`
Expected: FAIL — module not found.

- [ ] **Step 4: Write the implementation**

Create `scripts/measure-typst.mjs`:

```javascript
#!/usr/bin/env bun
import fs from "node:fs/promises";
import yaml from "js-yaml";
import { PDFDocument } from "pdf-lib";
import { renderTypstPdf } from "./render-typst.mjs";
import { paths } from "./lib/paths.mjs";

// Letter page usable height: (11in - 1in margins) * 96dpi = 960px
const PAGE_HEIGHT_PX = 960;
const LINE_HEIGHT_PX = 18;

export async function measureTypst({
  profilePath = paths.profile,
  masterPath = paths.master,
  selectionsPath,
  maxPages = 1,
} = {}) {
  // Pass 1: compile with auto height to get true content height
  const autoPdf = await renderTypstPdf({
    profilePath,
    masterPath,
    selectionsPath,
    pageHeight: "auto",
  });
  const autoDoc = await PDFDocument.load(autoPdf);
  const autoPage = autoDoc.getPage(0);
  // Auto-height page: height = content height + margins (0.5in top + 0.5in bottom = 1in = 72pt)
  const pageHeightPt = autoPage.getHeight();
  const marginPt = 72; // 0.5in * 2 margins
  const contentPt = pageHeightPt - marginPt;
  // Convert pt to px at 96dpi: 1pt = 96/72 px
  const contentPx = Math.round(contentPt * (96 / 72));

  const maxHeight = PAGE_HEIGHT_PX * maxPages;
  const overflowPx = Math.max(0, contentPx - maxHeight);

  return {
    pages: contentPx / PAGE_HEIGHT_PX,
    max_pages: maxPages,
    content_px: contentPx,
    page_px: PAGE_HEIGHT_PX,
    overflow_px: overflowPx,
    overflow_lines: Math.ceil(overflowPx / LINE_HEIGHT_PX),
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const selectionsPath = args.find((a) => !a.startsWith("--"));
  let maxPages = 1;
  if (selectionsPath) {
    const sel = yaml.load(await fs.readFile(selectionsPath, "utf8"));
    if (sel?.max_pages) maxPages = sel.max_pages;
  }
  const result = await measureTypst({ selectionsPath, maxPages });
  console.log(JSON.stringify(result, null, 2));
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `bun test tests/measure-typst.test.mjs`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add scripts/measure-typst.mjs tests/measure-typst.test.mjs templates/typst-default/resume.typ
git commit -m "Add measure-typst script with two-pass content height detection"
```

---

### Task 5: Create `export-typst.mjs` and Wire Up package.json

**Files:**

- Create: `scripts/export-typst.mjs`
- Modify: `package.json`

- [ ] **Step 1: Create the export script**

Create `scripts/export-typst.mjs`:

```javascript
#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import { renderTypstPdf } from "./render-typst.mjs";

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
```

- [ ] **Step 2: Add scripts to package.json**

Add to the `"scripts"` section in `package.json`:

```json
"export-typst": "bun run scripts/export-typst.mjs",
"measure-typst": "bun run scripts/measure-typst.mjs"
```

- [ ] **Step 3: Run end-to-end test with real data**

```bash
bun run export-typst --out /tmp/typst-test.pdf jobs/2026-04-20-superhuman-fullstack/selections.yaml
open /tmp/typst-test.pdf
```

Expected: PDF opens, shows your real resume with correct layout.

- [ ] **Step 4: Run measure-typst with real data**

```bash
bun run measure-typst jobs/2026-04-20-superhuman-fullstack/selections.yaml
```

Expected: JSON output with `pages` close to the HTML measure result (~0.97), `overflow_px: 0`.

- [ ] **Step 5: Commit**

```bash
git add scripts/export-typst.mjs package.json
git commit -m "Add export-typst CLI and wire up package.json scripts"
```

---

### Task 6: Visual QA and Template Tuning

**Files:**

- Modify: `templates/typst-default/resume.typ`

- [ ] **Step 1: Generate both PDFs side-by-side**

```bash
bun run export --out /tmp/html-resume.pdf jobs/2026-04-20-superhuman-fullstack/selections.yaml
bun run export-typst --out /tmp/typst-resume.pdf jobs/2026-04-20-superhuman-fullstack/selections.yaml
open /tmp/html-resume.pdf /tmp/typst-resume.pdf
```

- [ ] **Step 2: Compare and adjust**

Visually compare the two PDFs. Adjust spacing, font sizes, and grid proportions in `resume.typ` until the Typst output closely matches the HTML version. Key areas to check:

- Header alignment (name/contact info positioning)
- Section heading alignment (right-aligned labels)
- Bullet indentation and spacing
- Skills two-column balance
- Overall vertical density and page fill

- [ ] **Step 3: Verify ATS parsing**

Copy text from the Typst PDF (Cmd+A, Cmd+C in Preview). Paste into a text editor. Verify:

- Text is in correct reading order
- No garbled characters or split words
- Section headings are recognizable
- Bullet text is intact

- [ ] **Step 4: Commit final adjustments**

```bash
git add templates/typst-default/resume.typ
git commit -m "Tune Typst template spacing to match HTML output"
```

---

### Task 7: Run Full Test Suite

- [ ] **Step 1: Run all tests**

Run: `bun test`
Expected: All tests pass (existing HTML tests + new Typst tests).

- [ ] **Step 2: Final commit if any cleanup needed**

```bash
git add -A
git commit -m "Clean up Typst export implementation"
```
