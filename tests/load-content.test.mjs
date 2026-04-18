import { describe, test, expect } from "bun:test";
import { resolveResume } from "../scripts/lib/load-content.mjs";
import path from "node:path";

const fixturesDir = new URL("./fixtures/", import.meta.url).pathname;

describe("resolveResume", () => {
  test("applies selections, overrides bullet text, preserves role order", async () => {
    const resume = await resolveResume({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });

    expect(resume.profile.name).toBe("Test User");
    expect(resume.roles).toHaveLength(1);
    expect(resume.roles[0].id).toBe("acme-2022");
    expect(resume.roles[0].bullets).toHaveLength(2);
    expect(resume.roles[0].bullets[1].text).toBe(
      "Hired 5 engineers in 6 months for a growing platform team"
    );
    expect(resume.skills).toEqual([
      { name: "Python", category: "language", level: "expert" },
    ]);
    expect(resume.recognition).toEqual([
      { id: "sample-award", title: "Sample Award", description: "Best Migration", year: 2023 },
    ]);
  });

  test("recognition_include filters recognition entries by id", async () => {
    const resume = await resolveResume({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsOverride: {
        role_order: ["acme-2022"],
        bullets: { "acme-2022": [] },
        recognition_include: [],
      },
    });
    expect(resume.recognition).toEqual([]);
  });

  test("without selections returns full master", async () => {
    const resume = await resolveResume({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
    });
    expect(resume.roles[0].bullets).toHaveLength(2);
    expect(resume.roles[0].bullets[0].text).toBe("Led migration of 40M records");
  });

  test("passes template field through from selections", async () => {
    const resume = await resolveResume({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "selections-with-template.yaml"),
    });
    expect(resume.template).toBe("default");
  });

  test("template is undefined when not in selections", async () => {
    const resume = await resolveResume({
      profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
      masterPath: path.join(fixturesDir, "minimal-master.yaml"),
      selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
    });
    expect(resume.template).toBeUndefined();
  });

  test("throws on unknown bullet id in selections", async () => {
    await expect(
      resolveResume({
        profilePath: path.join(fixturesDir, "minimal-profile.yaml"),
        masterPath: path.join(fixturesDir, "minimal-master.yaml"),
        selectionsPath: path.join(fixturesDir, "minimal-selections.yaml"),
        selectionsOverride: {
          role_order: ["acme-2022"],
          bullets: { "acme-2022": [{ id: "does-not-exist" }] },
        },
      })
    ).rejects.toThrow(/does-not-exist/);
  });
});
