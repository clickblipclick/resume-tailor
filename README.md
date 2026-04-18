# Resume Tailor

Tailor a YAML-driven resume to a specific job description, produce a tagged PDF, and keep the whole workflow in a Claude skill. Your resume content stays in git; the output is machine-readable.

## Quick start

Prerequisites: [Bun](https://bun.sh) 1.1+.

```bash
bun install
bunx playwright install chromium
bun run setup
```

`setup` copies `content/*.example.yaml` to `content/*.yaml` (your private files, gitignored). Edit them with your details.

If you have existing resume PDFs/markdown, drop them into `inbox/` and run:
```bash
bun run ingest
```
Then invoke the `ingest-resume-history` Claude skill to reconcile them into `content/master.yaml`.

## Tailor for a job

```bash
bun run tailor path/to/job-description.txt
# or
bun run tailor https://example.com/job-posting
```

This creates `jobs/YYYY-MM-DD-<slug>/` with the JD and an empty `selections.yaml`. Invoke the `tailor-resume` Claude skill to fill in selections, iterate until the content fits, and export a tagged PDF.

## Live preview while editing

```bash
bun run preview [job-slug]
```

Open `http://localhost:4173`. Pass a job slug to preview that tailored resume; omit it to see the full master. The page reloads when you edit YAML, templates, or selections.

## Direct commands

- `bun run render [selections.yaml] [--out file.html]`
- `bun run measure [selections.yaml] [--html file.html]` — reports `pages`, `max_pages`, `content_px`, `page_px`, `overflow_px`, `overflow_lines`
- `bun run export [selections.yaml] [--out file.pdf]` — tagged PDF

## Page limit

By default, resumes are constrained to one page. To allow a longer resume, add `max_pages` to your `selections.yaml`:

```yaml
max_pages: 2
```

The `measure` command uses this to calculate overflow, and the `tailor-resume` skill respects it during the fit loop.

## Templates

Each template is a directory under `templates/` containing `resume.html.ejs` and `resume.css`. The built-in template is `templates/default/`.

To use a specific template for a job, set the `template` field in `selections.yaml`:

```yaml
template: default
```

To create a new template, copy an existing one and modify it:

```bash
cp -r templates/default templates/my-template
```

## Customizing design

- `templates/default/resume.html.ejs` controls structure and schema.org tagging.
- `templates/default/resume.css` controls visual design.

Create additional templates under `templates/<name>/` with the same two files.

## A note on accuracy

Claude helps draft and tailor your resume, but it can make mistakes — misrepresenting dates, inflating impact, or rewording bullets in ways that don't reflect what actually happened. Always proofread the final PDF yourself before sending it out.

## What lives in git

Template, CSS, scripts, docs, example content, this README. Your actual `master.yaml`, `profile.yaml`, `jobs/*`, and `inbox/` are gitignored.

## Tests

```bash
bun test
```
