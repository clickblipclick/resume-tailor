# Typst-Only PDF Pipeline

**Date:** 2026-04-21
**Status:** Approved

## Problem

The project maintains two parallel PDF pipelines (HTML/CSS via WeasyPrint, and Typst). Neither HTML rendering approach achieves both pixel-perfect design and clean copy/paste text in the PDF. The user's actual workflow is: Typst PDF for uploads, Affinity Publisher for polished visual output. The HTML pipeline is dead weight.

## Design

Remove the HTML/CSS/WeasyPrint pipeline. Typst becomes the sole render/measure/export path.

### Remove

- `scripts/render.mjs` (EJS/HTML rendering)
- `scripts/export-pdf.mjs` (WeasyPrint export)
- `scripts/measure.mjs` (WeasyPrint measurement)
- `scripts/preview.mjs` (HTML live-reload server)
- `scripts/lib/measure-weasyprint.py` (Python helper)
- `templates/default/` (HTML template + CSS)
- `ejs` dependency from package.json

### Rename

- `scripts/render-typst.mjs` → `scripts/render.mjs`
- `scripts/export-typst.mjs` → `scripts/export.mjs`
- `scripts/measure-typst.mjs` → `scripts/measure.mjs`
- `templates/typst-default/` → `templates/default/`
- `resume-typst.pdf` → `resume.pdf` in job folders

### Update

- `package.json` — remove old scripts, rename typst variants to primary names, drop `ejs` dep
- `scripts/lib/paths.mjs` — update template path references
- Tests — rename and update imports; remove HTML-only tests
- Claude skills (`tailor-resume`, `ingest-resume-history`) — update command references

### Not Changing

- Content loading (`load-content.mjs`, YAML structure)
- Job scaffolding (`tailor.mjs`)
- Ingestion (`ingest.mjs`)
- The Typst template itself (`resume.typ`)
- `typst watch` replaces the preview server (no new code needed)
