# Multi-Template Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow multiple resume templates (each a directory with `.html.ejs` + `.css`), selected per-job via `template` field in `selections.yaml`.

**Architecture:** Move current template files into `templates/default/`. Add a `templatePaths(name)` helper to `paths.mjs` that resolves a template name to its HTML and CSS paths, erroring if the directory doesn't exist. Thread the template name from selections through render, measure, export, and preview.

**Tech Stack:** Bun, EJS, Playwright, js-yaml

---

### Task 1: Move template files into `templates/default/`

**Files:**

- Move: `templates/resume.html.ejs` → `templates/default/resume.html.ejs`
- Move: `templates/resume.css` → `templates/default/resume.css`
- Modify: `scripts/lib/paths.mjs`

- [ ] **Step 1: Create the default subdirectory and move files**

```bash
mkdir -p templates/default
git mv templates/resume.html.ejs templates/default/resume.html.ejs
git mv templates/resume.css templates/default/resume.css
```

- [ ] **Step 2: Update `paths.mjs` to point to new locations and add `templatePaths()`**

Replace the full contents of `scripts/lib/paths.mjs` with:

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
  templateHtml: path.join(repoRoot, "templates", "default", "resume.html.ejs"),
  templateCss: path.join(repoRoot, "templates", "default", "resume.css"),
};

export function templatePaths(name = "default") {
  const dir = path.join(repoRoot, "templates", name);
  return {
    dir,
    html: path.join(dir, "resume.html.ejs"),
    css: path.join(dir, "resume.css"),
  };
}
```

Note: `paths.templateHtml` and `paths.templateCss` are kept for backward compatibility (they now point to `templates/default/`). New code should use `templatePaths(name)`.

- [ ] **Step 3: Run existing tests to verify nothing broke**

```bash
bun test
```

Expected: All tests pass (paths resolve to same files, just in a subdirectory).

- [ ] **Step 4: Commit**

```bash
git add templates/ scripts/lib/paths.mjs
git commit -m "Move template files into templates/default/ and add templatePaths()"
```

### Task 2: Thread template name through `resolveResume`

**Files:**

- Modify: `scripts/lib/load-content.mjs`
- Modify: `tests/load-content.test.mjs`
- Modify: `tests/fixtures/minimal-selections.yaml` (no change needed, but a new fixture)
- Create: `tests/fixtures/selections-with-template.yaml`

- [ ] **Step 1: Create test fixture with template field**

Create `tests/fixtures/selections-with-template.yaml`:

```yaml
template: default
role_order: [acme-2022]
bullets:
  acme-2022:
    - id: acme-led-migration
    - id: acme-hired-team
      override: Hired 5 engineers in 6 months for a growing platform team
skills_include: [Python]
```

- [ ] **Step 2: Write test for template field passthrough**

Add to `tests/load-content.test.mjs`:

```js
test("passes template field through from selections", async () => {
  const resume = await resolveResume({
    profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
    masterPath: path.join(fixturesDir, "minimal-master.yaml"),
    selectionsPath: path.join(fixturesDir, "selections-with-template.yaml"),
  });
  expect(resume.template).toBe("default");
});

test("template is undefined when not in selections", async () => {
  const resume = await resolveResume({
    profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
    masterPath: path.join(fixturesDir, "minimal-master.yaml"),
    selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
  });
  expect(resume.template).toBeUndefined();
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
bun test tests/load-content.test.mjs
```

Expected: Two new tests fail (template is not returned).

- [ ] **Step 4: Update `resolveResume` to pass through `template`**

In `scripts/lib/load-content.mjs`, update both return paths:

In the no-selections return (around line 22), add `template: undefined`:

```js
if (!selections) {
  return {
    profile,
    roles: master.roles,
    skills: master.skills ?? [],
    education: master.education ?? [],
    recognition: master.recognition ?? [],
    template: undefined,
  };
}
```

In the with-selections return (around line 54), add `template: selections.template`:

```js
return {
  profile,
  roles,
  skills,
  education: master.education ?? [],
  recognition,
  template: selections.template,
};
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
bun test tests/load-content.test.mjs
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add scripts/lib/load-content.mjs tests/load-content.test.mjs tests/fixtures/selections-with-template.yaml
git commit -m "Pass template field through resolveResume from selections"
```

### Task 3: Update render.mjs to use template name

**Files:**

- Modify: `scripts/render.mjs`
- Modify: `tests/render.test.mjs`

- [ ] **Step 1: Write test for rendering with explicit template name**

Add to `tests/render.test.mjs`:

```js
test("accepts template option and renders with that template", async () => {
  const html = await renderResumeHtml({
    profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
    masterPath: path.join(fixturesDir, "minimal-master.yaml"),
    selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    template: "default",
  });
  expect(html).toContain("Test User");
  expect(html).toContain('itemtype="https://schema.org/Person"');
});
```

- [ ] **Step 2: Write test for error on unknown template**

Add to `tests/render.test.mjs`:

```js
import fs from "node:fs/promises";

test("throws when template directory does not exist", async () => {
  await expect(
    renderResumeHtml({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      template: "nonexistent",
    }),
  ).rejects.toThrow(/nonexistent/);
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
bun test tests/render.test.mjs
```

Expected: New tests fail (render doesn't accept `template` option).

- [ ] **Step 4: Update `renderResumeHtml` to use template name**

Replace `scripts/render.mjs`:

```js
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
  const html = ejs.render(
    tplSource,
    {
      ...resume,
      cssHref: cssHref ?? path.relative(path.dirname(tp.html), tp.css),
    },
    { filename: tp.html },
  );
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
```

Key changes:

- Imports `templatePaths` from paths.mjs
- `resolveTemplatePaths()` validates the template directory exists (throws ENOENT with template name in message on missing)
- Uses `template` param → `resume.template` from selections → `"default"` fallback chain
- CLI no longer manually computes cssHref — `renderResumeHtml` handles it internally

- [ ] **Step 5: Run tests to verify they pass**

```bash
bun test tests/render.test.mjs
```

Expected: All tests pass.

- [ ] **Step 6: Commit**

```bash
git add scripts/render.mjs tests/render.test.mjs
git commit -m "Update render to resolve template by name from selections"
```

### Task 4: Update measure.mjs to use template-aware CSS path

**Files:**

- Modify: `scripts/measure.mjs`

- [ ] **Step 1: Update `measureHtml` and its CLI to resolve CSS from selections template**

The `measureHtml` function itself doesn't need to change — it takes a `cssPath` parameter. The CLI block needs to resolve the correct CSS path from the selections template field.

Update the CLI block in `scripts/measure.mjs` (the `if (import.meta.main)` section):

```js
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
  let cssPath;
  const selectionsPath = args.find((a) => !a.startsWith("--"));
  if (selectionsPath) {
    const sel = yaml.load(await fs.readFile(selectionsPath, "utf8"));
    if (sel?.max_pages) maxPages = sel.max_pages;
    if (sel?.template) cssPath = templatePaths(sel.template).css;
  }
  const result = await measureHtml(html, { cssPath, maxPages });
  console.log(JSON.stringify(result, null, 2));
}
```

Add `templatePaths` import at the top:

```js
import { paths, templatePaths } from "./lib/paths.mjs";
```

- [ ] **Step 2: Run tests**

```bash
bun test tests/measure.test.mjs
```

Expected: All pass (measure tests use inline HTML, not selections).

- [ ] **Step 3: Commit**

```bash
git add scripts/measure.mjs
git commit -m "Resolve template CSS path from selections in measure CLI"
```

### Task 5: Update export-pdf.mjs to use template-aware CSS path

**Files:**

- Modify: `scripts/export-pdf.mjs`

- [ ] **Step 1: Update `htmlToTaggedPdf` and `exportPdfBuffer` to resolve CSS from template**

Replace `scripts/export-pdf.mjs`:

```js
#!/usr/bin/env bun
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { renderResumeHtml } from "./render.mjs";
import { templatePaths } from "./lib/paths.mjs";

async function htmlToTaggedPdf(html, { cssPath } = {}) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    if (cssPath) {
      const css = await fs.readFile(cssPath, "utf8");
      await page.addStyleTag({ content: css });
    }
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: "Letter",
      printBackground: true,
      tagged: true,
      margin: { top: "0.5in", bottom: "0.5in", left: "0.5in", right: "0.5in" },
    });
  } finally {
    await browser.close();
  }
}

export async function exportPdfBuffer({ profilePath, masterPath, selectionsPath, template } = {}) {
  const html = await renderResumeHtml({ profilePath, masterPath, selectionsPath, template });
  return await htmlToTaggedPdf(html);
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

Key change: `exportPdfBuffer` accepts `template` and passes it to `renderResumeHtml`. CSS is now inlined by `renderResumeHtml` (via `inlineCss`), so `htmlToTaggedPdf` no longer needs a separate `cssPath` from paths.

Wait — looking at the original code, the export uses `renderResumeHtml` without `inlineCss`, then passes CSS separately to `htmlToTaggedPdf` via `addStyleTag`. Since `renderResumeHtml` now resolves the template internally, we should use `inlineCss: true` instead:

```js
export async function exportPdfBuffer({ profilePath, masterPath, selectionsPath, template } = {}) {
  const html = await renderResumeHtml({
    profilePath,
    masterPath,
    selectionsPath,
    template,
    inlineCss: true,
  });
  return await htmlToTaggedPdf(html);
}
```

And remove the `cssPath` parameter from `htmlToTaggedPdf`:

```js
async function htmlToTaggedPdf(html) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: "Letter",
      printBackground: true,
      tagged: true,
      margin: { top: "0.5in", bottom: "0.5in", left: "0.5in", right: "0.5in" },
    });
  } finally {
    await browser.close();
  }
}
```

- [ ] **Step 2: Run tests**

```bash
bun test tests/export.test.mjs
```

Expected: All pass.

- [ ] **Step 3: Commit**

```bash
git add scripts/export-pdf.mjs
git commit -m "Simplify export to use inlineCss from template-aware render"
```

### Task 6: Update preview.mjs to serve template-aware CSS

**Files:**

- Modify: `scripts/preview.mjs`

- [ ] **Step 1: Update preview to resolve CSS from selections template**

In `scripts/preview.mjs`, the `/resume.css` route currently reads from `paths.templateCss`. It needs to resolve the CSS path from the selections file's template field.

Add imports and a helper at the top:

```js
import yaml from "js-yaml";
import { paths, templatePaths } from "./lib/paths.mjs";
```

(Replace the existing `import { paths } from "./lib/paths.mjs";`)

Add a helper to resolve the template CSS from the current selections:

```js
async function currentTemplateCss() {
  if (defaultSelectionsPath) {
    try {
      const sel = yaml.load(await fs.readFile(defaultSelectionsPath, "utf8"));
      if (sel?.template) return templatePaths(sel.template).css;
    } catch {}
  }
  return templatePaths("default").css;
}
```

Update the `/resume.css` route in `handle()`:

```js
if (url.pathname === "/resume.css") {
  const cssPath = await currentTemplateCss();
  const css = await fs.readFile(cssPath, "utf8");
  return new Response(css, { headers: { "Content-Type": "text/css" } });
}
```

- [ ] **Step 2: Run a quick manual test**

```bash
bun run preview &
# Open http://localhost:4173 in a browser, verify it loads
kill %1
```

- [ ] **Step 3: Commit**

```bash
git add scripts/preview.mjs
git commit -m "Serve template-specific CSS in preview server"
```

### Task 7: Update tailor-resume skill and README

**Files:**

- Modify: `.claude/skills/tailor-resume/SKILL.md`
- Modify: `README.md`

- [ ] **Step 1: Update tailor-resume skill**

In `.claude/skills/tailor-resume/SKILL.md`, in the "Propose initial selections" section (around the example `selections.yaml` format), add guidance to include a `template` field:

After the "Excluding:" / "Rewording:" example block, before "Wait for user approval", add:

```
Template:
  - template: default — using the standard template unless the user requests otherwise.
```

Also update the example selections format in the skill to show the `template` field. In section 2 "Propose initial selections", after the rewording example, mention:

```
The proposed `selections.yaml` must include a `template` field (default: `"default"`).
```

- [ ] **Step 2: Update README**

Add a new section after "Page limit" and before "Customizing design":

````markdown
## Templates

Each template is a directory under `templates/` containing `resume.html.ejs` and `resume.css`. The built-in template is `templates/default/`.

To use a specific template for a job, set the `template` field in `selections.yaml`:

```yaml
template: default
```
````

To create a new template, copy an existing one and modify it:

```bash
cp -r templates/default templates/my-template
```

````

Update the "Customizing design" section to reference the new path:

```markdown
## Customizing design

- `templates/default/resume.html.ejs` controls structure and schema.org tagging.
- `templates/default/resume.css` controls visual design.

Create additional templates under `templates/<name>/` with the same two files.
````

- [ ] **Step 3: Commit**

```bash
git add .claude/skills/tailor-resume/SKILL.md README.md
git commit -m "Document multi-template support in README and tailor skill"
```

- [ ] **Step 4: Run full test suite**

```bash
bun test
```

Expected: All tests pass.
