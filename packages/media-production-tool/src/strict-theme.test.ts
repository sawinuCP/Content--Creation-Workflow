import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Prompt 5 item 7: layout numbers live only in config/theme.json. Any literal
 * safe-zone or caption-size value used as a layout constant in renderer or
 * component source fails this test.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");

const ROOTS = [
  "packages/media-production-tool/src",
  "packages/composition-templates/src",
];

const PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "safe-zone literal", re: /\b(?:topPx|bottomPx|leftPx|rightPx)\s*[:=]\s*(?:290|420|60|130)\b/ },
  { name: "caption-size literal", re: /\bsizePx\s*[:=]\s*68\b/ },
];

async function sourceFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await sourceFiles(full)));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("strict theme source", () => {
  it("has no hardcoded safe-zone or caption-size literals in renderer/component source", async () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      for (const file of await sourceFiles(path.join(repoRoot, root))) {
        const text = await readFile(file, "utf8");
        for (const { name, re } of PATTERNS) {
          if (re.test(text)) offenders.push(`${path.relative(repoRoot, file)}: ${name}`);
        }
      }
    }
    expect(offenders, `\n${offenders.join("\n")}`).toEqual([]);
  });
});
