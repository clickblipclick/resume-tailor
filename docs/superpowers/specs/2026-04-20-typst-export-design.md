# Typst Parallel Export

## Goal

Add a Typst-based PDF export path that produces resumes with clean, ATS-parseable text layers. Runs parallel to the existing HTML/Playwright pipeline — HTML stays for preview and iteration, Typst for final PDF export when ATS compatibility matters.

## Architecture

### New files

```
templates/typst-default/
  resume.typ              # Typst template
  fonts/
    Inter.ttf             # (or multiple weights)
    Inter-Italic.ttf
    OFL.txt               # SIL Open Font License
scripts/
  render-typst.mjs        # Resolve data → JSON → typst compile → PDF buffer
  measure-typst.mjs       # Compile + read PDF dimensions → measure JSON
  export-typst.mjs        # CLI wrapper: write PDF to disk
```

### Data flow

```
selections.yaml + master.yaml + profile.yaml
        ↓
  load-content.mjs (resolveResume) — shared with HTML pipeline
        ↓
  JSON temp file (written to /tmp or OS temp dir)
        ↓
  typst compile templates/typst-default/resume.typ
    --input data=<temp-json-path>
    --font-path templates/typst-default/fonts/
    --output <output.pdf>
        ↓
  PDF with clean text layer
```

### Template design (`resume.typ`)

Pixel-close match to the existing HTML/CSS default template:

- **Font:** Inter (bundled), SIL OFL licensed
- **Page:** US Letter, 0.5in margins all sides (usable area: 7.5in × 10in)
- **Layout:** 6-column grid via Typst `grid()`. Section headings right-aligned in column 1, content spanning columns 2-6.
- **Typography:** 14pt name (weight 600), 12pt section headings (weight 600), 9pt body text, 12pt baseline line-height
- **Experience entries:** Company bold + title, dates right-aligned in muted color (#5d5161), bullet list below
- **Skills:** Two-column layout, category headings bold, skills comma-separated inline
- **Recognition:** Bold title — description, year
- **Education:** School — degree · year

### Measure strategy

Two-pass approach to get pixel-level overflow metrics:

1. **Pass 1:** Compile with standard Letter page. Read page count from PDF via `pdf-lib`.
2. **Pass 2:** Compile with artificially tall single page (e.g. `height: 100in`). Read the content bounding box / page height to determine true content height in points. Convert to pixels (1pt = 1.333px at 96dpi).

Output format matches existing measure JSON:

```json
{
  "pages": 0.97,
  "max_pages": 1,
  "content_px": 931,
  "page_px": 960,
  "overflow_px": 0,
  "overflow_lines": 0
}
```

Constants: `PAGE_HEIGHT_PX = 960` (10in × 96dpi), `LINE_HEIGHT_PX = 18` (12pt × 1.333).

### CLI interface

```bash
# Export PDF via Typst
bun run export-typst --out jobs/<slug>/resume.pdf <selections.yaml>

# Measure fit via Typst (optional, for verification)
bun run measure-typst <selections.yaml>
```

### Integration with tailor skill

The tailor skill's render/measure loop remains on the HTML pipeline (fast browser-based iteration). Typst is invoked as a final export step:

- After `bun run export`, optionally run `bun run export-typst` for an ATS-friendly version
- The tailor skill can be updated later to offer both export formats

### Typst installation

Scripts check for `typst` on PATH at startup. If not found, exit with:

```
Error: typst not found. Install with: brew install typst
```

### Dependencies

- `typst` CLI (`brew install typst`) — not an npm dependency
- `pdf-lib` npm package — for reading page count/dimensions in measure script
- Inter font files (bundled in template directory, ~300KB for regular + italic)

## Scope boundaries

- No changes to the HTML pipeline
- No changes to `selections.yaml` schema
- No changes to `load-content.mjs` (data resolution stays shared)
- Template field in selections.yaml is NOT used to select Typst — it's a separate command
- Preview server stays HTML-only
