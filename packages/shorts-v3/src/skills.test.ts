import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRootFromConfigModule } from "./config.js";
import { lintSkills } from "./skills.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

describe("v3 skill contract", () => {
  it("ships thirteen lint-clean skills with references, examples, and eval cases", async () => {
    const result = await lintSkills(repoRoot);
    expect(result.checked).toBe(13);
    expect(result.errors).toEqual([]);
  }, 30_000);
});
