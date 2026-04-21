# WeasyPrint PDF Export

Replace Playwright/Chromium PDF generation with WeasyPrint to produce PDFs with proper text primitives for machine-readability and clean copy-paste, while keeping the existing EJS + CSS template workflow.

## Approach

CLI wrapper: call `weasyprint` as a subprocess from Bun scripts. No Python project scaffolding, no microservice. The EJS render pipeline stays untouched; only the last-mile PDF generation changes.

## Prerequisites

- `brew install weasyprint` (provides both the CLI and Python library; brings Pango, Cairo, etc.)

## Changes

### `scripts/export-pdf.mjs`

Replace `htmlToTaggedPdf()` (Playwright) with a function that:

1. Writes rendered HTML (with inlined CSS) to a temp file
2. Calls `weasyprint <tmp>.html <tmp>.pdf` via subprocess
3. Reads back the PDF buffer, deletes temp files
4. Returns the buffer

The public `exportPdfBuffer()` signature is unchanged. CLI behavior is unchanged.

### `scripts/measure.mjs`

Replace Playwright browser measurement with a subprocess call to a Python helper.

The `measureHtml()` function:

1. Writes HTML to a temp file
2. Calls `python3 scripts/lib/measure-weasyprint.py <tmp>.html --max-pages N`
3. Parses JSON output

Return shape changes to:

```js
{
  pages: 1.02,    // fractional page count (content height / page height)
  max_pages: 1,   // from selections
}
```

Dropped fields: `content_px`, `page_px`, `overflow_px`, `overflow_lines`. The fractional page count is sufficient for estimating cuts in the tailor loop.

### `scripts/lib/measure-weasyprint.py` (new)

Small Python script (~20 lines) that:

1. Takes an HTML file path argument and optional `--max-pages N`
2. Uses `weasyprint` Python API to render the document
3. Computes fractional page count from total content height vs. single page content height
4. Outputs JSON to stdout

### `templates/default/resume.css`

May need minor adjustments for WeasyPrint CSS compatibility. Key areas to verify:

- `subgrid` support (WeasyPrint may not support it — fallback needed)
- `text-wrap: pretty` (may be ignored, which is fine)
- `@page` / `@media print` rules (WeasyPrint uses `@page` natively, print media rules may need adjustment)
- Grid layout support in general (WeasyPrint's CSS grid support should be checked)

### `package.json`

- Remove `playwright` dependency
- Remove any Playwright-specific scripts if present

### No changes

- `scripts/render.mjs` — untouched
- `scripts/preview.mjs` — already a pure Bun HTTP server, no Playwright
- `scripts/export-typst.mjs` — separate path, untouched
- `templates/default/resume.html.ejs` — untouched

## Callers to update

Any script that imports from `measure.mjs` and reads `overflow_px` or `overflow_lines` needs to switch to using the `pages` fractional value. This includes `tailor.mjs` and any automated tailoring logic.

## Testing

- Render an existing selections.yaml through the new export path and visually compare the PDF to the Playwright version
- Verify text copies cleanly from the WeasyPrint PDF
- Run the measure script and confirm the fractional page count is reasonable
- Test the tailor loop end-to-end with the new measure output
