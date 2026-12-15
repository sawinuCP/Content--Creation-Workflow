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

import { cp, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";

async function sourceText(dir: string): Promise<string> {
  let text = "";
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      text += await sourceText(full);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) text += await readFile(full, "utf8");
  }
  return text;
}

async function copyOfRepoSkills(): Promise<string> {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "skills-lint-"));
  await cp(path.join(repoRoot, "skills"), path.join(tmp, "skills"), { recursive: true });
  await cp(path.join(repoRoot, "config"), path.join(tmp, "config"), { recursive: true });
  return tmp;
}

describe("skill lint fails on bad skills", () => {
  it("fewer than 4 eval cases", async () => {
    const tmp = await copyOfRepoSkills();
    const file = path.join(tmp, "skills", "hook-doctor", "eval-cases.json");
    const cases = JSON.parse(await readFile(file, "utf8")).slice(0, 3);
    await writeFile(file, JSON.stringify(cases));
    expect((await lintSkills(tmp)).errors.join("\n")).toMatch(/hook-doctor: eval-cases.json needs at least 4 cases/);
  });
  it("missing eval-cases.json", async () => {
    const tmp = await copyOfRepoSkills();
    await (await import("node:fs/promises")).rm(path.join(tmp, "skills", "hook-doctor", "eval-cases.json"));
    expect((await lintSkills(tmp)).errors.join("\n")).toMatch(/hook-doctor: eval-cases.json is missing/);
  });
  it("SKILL.md over the line budget", async () => {
    const tmp = await copyOfRepoSkills();
    const file = path.join(tmp, "skills", "hook-doctor", "SKILL.md");
    await writeFile(file, `${await readFile(file, "utf8")}\n${"filler line\n".repeat(200)}`);
    expect((await lintSkills(tmp)).errors.join("\n")).toMatch(/hook-doctor: SKILL.md has \d+ lines \(budget 200\)/);
  });
});

describe("skill eval cases name real findings", () => {
  it("every CODE_LIKE token in an expect string exists in the source", async () => {
    const source = await sourceText(path.join(repoRoot, "packages"));
    const names = JSON.parse(await readFile(path.join(repoRoot, "config", "skills.json"), "utf8")).skills as string[];
    const unknown: string[] = [];
    for (const name of names) {
      const cases = JSON.parse(await readFile(path.join(repoRoot, "skills", name, "eval-cases.json"), "utf8")) as Array<{ id: string; expect: string }>;
      for (const c of cases) {
        for (const token of c.expect.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/g) ?? []) {
          if (!source.includes(`"${token}"`) && !source.includes(`'${token}'`) && !source.includes(`\`${token}\``)) unknown.push(`${name}/${c.id}: ${token}`);
        }
      }
    }
    expect(unknown).toEqual([]);
  });
});
