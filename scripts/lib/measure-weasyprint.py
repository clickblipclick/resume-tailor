#!/opt/homebrew/Cellar/weasyprint/68.1/libexec/bin/python
"""Measure a resume HTML file using WeasyPrint and report fractional page count."""
import argparse
import json
import sys

from weasyprint import HTML


def measure(html_path, max_pages=1):
    doc = HTML(filename=html_path).render()
    page_count = len(doc.pages)

    if page_count == 0:
        print(json.dumps({"pages": 0, "max_pages": max_pages}))
        return

    total_height = sum(page.height for page in doc.pages)
    single_page_height = doc.pages[0].height
    fractional_pages = total_height / single_page_height if single_page_height > 0 else 0

    print(json.dumps({"pages": round(fractional_pages, 4), "max_pages": max_pages}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("html_file")
    parser.add_argument("--max-pages", type=int, default=1)
    args = parser.parse_args()
    measure(args.html_file, args.max_pages)
