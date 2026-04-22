# Resume Tailor

Tailor a YAML-driven resume to a specific job description, produce a tagged PDF, and keep the whole workflow in a Claude skill. Your resume content stays in git; the output is machine-readable.

## Quick start

Prerequisites: [Bun](https://bun.sh) 1.1+, [Typst](https://github.com/typst/typst#installation) 0.12+.

```bash
bun install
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

## Claude Code skills

The tailoring workflow is driven by [Claude Code](https://docs.anthropic.com/en/docs/claude-code) skills in `.claude/skills/`. These skills handle proposing bullet selections, fitting content to a page limit, and exporting the final PDF. You can run the scripts directly without Claude Code, but the skills automate the editorial judgment calls.

- **`tailor-resume`** — Given a job description, proposes which bullets to include/exclude/reword, iterates on fit, and exports a PDF.
- **`ingest-resume-history`** — Extracts text from PDFs/markdown in `inbox/` and reconciles them into `content/master.yaml`.

## Direct commands

- `bun run render [selections.yaml] [--out file.pdf]` — render a PDF
- `bun run measure [selections.yaml]` — reports `pages`, `max_pages`, `content_px`, `page_px`, `overflow_px`, `overflow_lines`
- `bun run export [selections.yaml] [--out file.pdf]` — tagged PDF

## Page limit

By default, resumes are constrained to one page. To allow a longer resume, add `max_pages` to your `selections.yaml`:

```yaml
max_pages: 2
```

The `measure` command uses this to calculate overflow, and the `tailor-resume` skill respects it during the fit loop.

## Templates

Each template is a directory under `templates/` containing a `resume.typ` (Typst) template and a `fonts/` directory. The built-in template is `templates/default/`.

To use a specific template for a job, set the `template` field in `selections.yaml`:

```yaml
template: default
```

To create a new template, copy an existing one and modify it:

```bash
cp -r templates/default templates/my-template
```

## Content schema

`content/master.yaml` holds all your resume content. See `content/master.example.yaml` for the minimal structure. The full schema supports:

```yaml
roles:
  - id: company-year        # stable ID, referenced in selections
    company: Acme Corp
    title: Senior Engineer
    start: 2022-03
    end: present             # or YYYY-MM
    location: Remote
    tags: [frontend, react]  # for filtering
    summary: One-line role summary.
    bullets:
      - id: company-shipped-feature
        text: Shipped the feature that did the thing.
        tags: [react, performance]

skills:
  - { name: React, category: frontend, level: expert }
  - { name: Node.js, category: backend, level: advanced }
  # proper: false lowercases the name when not first in a list
  - { name: Design systems, category: specialty, level: expert, proper: false }

# Optional: control how skill categories display
category_labels:
  frontend: Frontend
  backend: "Backend & Data"
  specialty: "Systems & Specialties"

education:
  - id: school-degree
    school: University Name
    degree: B.S. Computer Science
    year: 2016

recognition:
  - id: award-name
    title: Award Title
    description: What it was for
    year: 2024
```

## A note on accuracy

Claude helps draft and tailor your resume, but it can make mistakes — misrepresenting dates, inflating impact, or rewording bullets in ways that don't reflect what actually happened. Always proofread the final PDF yourself before sending it out.

## What lives in git

Template, scripts, docs, example content, this README. Your actual `master.yaml`, `profile.yaml`, `jobs/*`, and `inbox/` are gitignored.

## Tests

```bash
bun test
```
