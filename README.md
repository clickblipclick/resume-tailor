# Resume Tailor

Tailor a YAML-driven resume to a specific job description, produce a one-page tagged PDF, and keep the whole workflow in a Claude skill. Your resume content stays in git; the output is machine-readable.

## Quick start

Prerequisites: [mise](https://mise.jdx.dev) for tool version pinning.

```bash
mise install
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
```

This creates `jobs/YYYY-MM-DD-<slug>/` with the JD and an empty `selections.yaml`. Invoke the `tailor-resume` Claude skill to fill in selections, iterate until the content fits one page, and export a tagged PDF.

## Live preview while editing

```bash
bun run preview
```

Open `http://localhost:4173`. The page reloads when you edit YAML, templates, or selections.

## Direct commands

- `bun run render [selections.yaml] [--out file.html]`
- `bun run measure [--html file.html]` — reports `pages`, `overflow_px`, `overflow_lines`
- `bun run export [selections.yaml] [--out file.pdf]` — tagged PDF with `selections.yaml` embedded as an attachment

## Customizing design

- `templates/resume.html.ejs` controls structure and schema.org tagging.
- `templates/resume.css` controls visual design.

## What lives in git

Template, CSS, scripts, skills, example content, this README. Your actual `master.yaml`, `profile.yaml`, `jobs/*`, and `inbox/` are gitignored.

## Tests

```bash
bun test
```
