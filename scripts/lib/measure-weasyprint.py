#!/opt/homebrew/Cellar/weasyprint/68.1/libexec/bin/python
"""Measure a resume HTML file using WeasyPrint and report fractional page count."""
import argparse
import json
import re

from weasyprint import HTML, CSS


def measure(html_path, max_pages=1):
    html = open(html_path).read()

    # Normal render to get page dimensions and margins
    doc = HTML(string=html).render()
    if not doc.pages:
        print(json.dumps({"pages": 0, "max_pages": max_pages}))
        return

    pb = doc.pages[0]._page_box
    content_area = doc.pages[0].height - pb.margin_top - pb.margin_bottom

    # Tall-page render to get true content height on a single page
    html_no_page = re.sub(r"@page\s*\{[^}]*\}", "", html)
    tall_css = CSS(string="@page { size: 8.5in 200in; margin: 0.5in; }")
    tall_doc = HTML(string=html_no_page).render(stylesheets=[tall_css])
    body_box = tall_doc.pages[0]._page_box.children[0]
    content_height = body_box.height

    fractional_pages = content_height / content_area if content_area > 0 else 0
    print(json.dumps({"pages": round(fractional_pages, 4), "max_pages": max_pages}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("html_file")
    parser.add_argument("--max-pages", type=int, default=1)
    args = parser.parse_args()
    measure(args.html_file, args.max_pages)
