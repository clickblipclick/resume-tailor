import { describe, test, expect } from "bun:test";
import { renderResumeHtml } from "../scripts/render.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("renderResumeHtml", () => {
  test("produces HTML with semantic tags and schema.org attrs", async () => {
    const html = await renderResumeHtml({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(html).toContain('itemtype="https://schema.org/Person"');
    expect(html).toContain('itemprop="roleName"');
    expect(html).toContain("Test User");
    expect(html).toContain("Hired 5 engineers in 6 months");
    expect(html).toContain('data-bullet-id="acme-hired-team"');
    expect(html).toContain('data-role-id="acme-2022"');
    expect(html).toContain('data-recognition-id="sample-award"');
    expect(html).toContain("Sample Award");
  });

  test("accepts template option and renders with that template", async () => {
    const html = await renderResumeHtml({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
      template: "default",
    });
    expect(html).toContain("Test User");
    expect(html).toContain('itemtype="https://schema.org/Person"');
  });

  test("throws when template directory does not exist", async () => {
    await expect(
      renderResumeHtml({
        profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
        masterPath: path.join(fixturesDir, "minimal-master.yaml"),
        template: "nonexistent",
      })
    ).rejects.toThrow(/nonexistent/);
  });
});
