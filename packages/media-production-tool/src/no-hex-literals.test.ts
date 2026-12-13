import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Prompt 13 Step 4: colours come from the theme pack, never from hex literals
 * in Remotion components. Scans the renderer container and the shared
 * composition templates.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");

const ROOTS = ["containers", "packages/composition-templates/src"];
const HEX = /#[0-9a-fA-F]{3,8}\b/g;

async function tsxFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      out.push(...(await tsxFiles(full)));
    } else if (entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("no hex literals in Remotion components", () => {
  it("finds only theme-driven colours in containers and composition templates", async () => {
    const offenders: string[] = [];
    let scanned = 0;
    for (const root of ROOTS) {
      for (const file of await tsxFiles(path.join(repoRoot, root))) {
        scanned += 1;
        const text = await readFile(file, "utf8");
        for (const match of text.matchAll(HEX)) {
          offenders.push(`${path.relative(repoRoot, file)}: ${match[0]}`);
        }
      }
    }
    expect(scanned).toBeGreaterThan(0);
    expect(offenders, `\n${offenders.join("\n")}`).toEqual([]);
  });
});
