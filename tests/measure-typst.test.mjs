import { describe, test, expect } from "bun:test";
import { measureTypst } from "../scripts/measure-typst.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("measureTypst", () => {
  test("returns measure JSON for minimal fixtures", async () => {
    const result = await measureTypst({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(result).toHaveProperty("pages");
    expect(result).toHaveProperty("max_pages", 1);
    expect(result).toHaveProperty("content_px");
    expect(result).toHaveProperty("page_px", 960);
    expect(result).toHaveProperty("overflow_px");
    expect(result).toHaveProperty("overflow_lines");
    expect(result.pages).toBeLessThanOrEqual(1);
    expect(result.overflow_px).toBe(0);
  }, 15000);
});
