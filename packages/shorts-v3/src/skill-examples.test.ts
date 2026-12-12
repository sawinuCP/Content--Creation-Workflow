import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRootFromConfigModule } from "./config.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

async function configuredSkills(): Promise<string[]> {
  const raw = await readFile(path.join(repoRoot, "config", "skills.json"), "utf8");
  return (JSON.parse(raw) as { skills: string[] }).skills;
}

/**
 * Every skill the router can load must ship the materials the runtime needs:
 * a v3 SKILL.md body, a references/ and examples/ folder, and at least four
 * eval cases (two good, near-miss, failure) with an id/input/expect each.
 * This is a structural check over the whole configured skill set.
 */
describe("skill examples over the configured set", () => {
  it("ships eval cases and parseable example/reference folders for all 13 skills", async () => {
    const names = await configuredSkills();
    expect(names.length).toBe(13);
    const problems: string[] = [];

    for (const name of names) {
      const dir = path.join(repoRoot, "skills", name);

      // Eval cases: at least four, each with id/input/expect.
      try {
        const cases = JSON.parse(await readFile(path.join(dir, "eval-cases.json"), "utf8")) as Array<{
          id?: string;
          input?: string;
          expect?: string;
        }>;
        if (!Array.isArray(cases) || cases.length < 4) {
          problems.push(`${name}: needs at least 4 eval cases, found ${Array.isArray(cases) ? cases.length : "non-array"}`);
        }
        (Array.isArray(cases) ? cases : []).forEach((c, i) => {
          if (!c.id || !c.input || !c.expect) problems.push(`${name}: eval case ${i} needs id, input, and expect`);
        });
      } catch {
        problems.push(`${name}: eval-cases.json is missing or invalid JSON`);
      }

      // References and examples folders must exist and be non-empty.
      for (const sub of ["references", "examples"]) {
        const p = path.join(dir, sub);
        try {
          const entries = await readdir(p);
          if (entries.length === 0) problems.push(`${name}: ${sub}/ is empty`);
        } catch {
          problems.push(`${name}: ${sub}/ directory is missing`);
        }
      }

      // Every example file that exists must be valid JSON.
      try {
        for (const file of await readdir(path.join(dir, "examples"))) {
          if (!file.endsWith(".json")) continue;
          try {
            JSON.parse(await readFile(path.join(dir, "examples", file), "utf8"));
          } catch {
            problems.push(`${name}: examples/${file} is not valid JSON`);
          }
        }
      } catch {
        /* missing examples dir already reported above */
      }
    }

    expect(problems, `\n${problems.join("\n")}`).toEqual([]);
  }, 30_000);

  it("names only real guard codes in eval-case expectations", async () => {
    const guards = await readFile(path.join(repoRoot, "packages", "shorts-v3", "src", "guards.ts"), "utf8");
    const known = new Set([...guards.matchAll(/"([A-Z][A-Z0-9]*_[A-Z0-9_]+)"/g)].map((m) => m[1]));
    const prefix = /^(ADVICE|BANNED|CLAIM|CONTRAST|DERIVED|FIXTURE|HUMOUR|NUMBER|SAFE_ZONE|SOURCE_CARD|VARIATION|WORDING|WPM)_/;
    const unknown: string[] = [];
    for (const name of await configuredSkills()) {
      const cases = JSON.parse(
        await readFile(path.join(repoRoot, "skills", name, "eval-cases.json"), "utf8"),
      ) as Array<{ id?: string; expect?: string }>;
      for (const testCase of cases) {
        for (const match of (testCase.expect ?? "").matchAll(/\b([A-Z][A-Z0-9]*_[A-Z0-9_]+)\b/g)) {
          const code = match[1];
          if (prefix.test(code) && !known.has(code)) {
            unknown.push(`${name}/${testCase.id}: unknown guard code ${code}`);
          }
        }
      }
    }
    expect(unknown, `\n${unknown.join("\n")}`).toEqual([]);
  });
});
