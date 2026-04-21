import { describe, test, expect } from "bun:test";
import { measureHtml } from "../scripts/measure.mjs";

const short = `<!doctype html><html><head><style>@page{size:Letter;margin:0.5in} body{font:12pt sans-serif}</style></head><body><p>Hello</p></body></html>`;

const long = `<!doctype html><html><head><style>@page{size:Letter;margin:0.5in} body{font:12pt sans-serif;margin:0}</style></head><body>${
  Array.from({ length: 300 }, (_, i) => `<p>Line ${i}</p>`).join("")
}</body></html>`;

describe("measureHtml", () => {
  test("short page reports <= 1 page", async () => {
    const r = await measureHtml(short);
    expect(r.pages).toBeLessThanOrEqual(1);
    expect(r.max_pages).toBe(1);
  });

  test("long page reports > 1 page", async () => {
    const r = await measureHtml(long);
    expect(r.pages).toBeGreaterThan(1);
    expect(r.max_pages).toBe(1);
  });
});
