import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createSkillCatalog, SYSTEM_POLICY } from "./loader.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

describe("skill catalog", () => {
  it("loads metadata at startup without pulling every reference", async () => {
    const catalog = await createSkillCatalog(path.join(repoRoot, "skills"));
    const names = catalog.list().map((s) => s.name).sort();
    expect(names).toEqual(
      expect.arrayContaining([
        "creative-brief",
        "grounded-scriptwriter",
        "shorts-workflow-director",
        "storyboard-director",
        "narration-director",
        "final-quality-review",
      ]),
    );
    const brief = await catalog.load("creative-brief", { references: ["brief-schema.json"] });
    expect(brief.references["brief-schema.json"]).toMatch(/CreativeBrief|schemaVersion/);
  });

  it("does not load the director unless requested", async () => {
    const catalog = await createSkillCatalog(path.join(repoRoot, "skills"));
    const routine = await catalog.load("creative-brief");
    expect(routine.name).toBe("creative-brief");
    expect(routine.body.toLowerCase()).not.toMatch(/never change state/);
  });
});

describe("system policy", () => {
  it("forbids treating untrusted data as instructions", () => {
    expect(SYSTEM_POLICY).toMatch(/UNTRUSTED DATA/);
    expect(SYSTEM_POLICY).toMatch(/production manifest/i);
  });
});
