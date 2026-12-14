import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The Docker renderer only installs containers/remotion-renderer/package.json, so every bare import in the kit must be declared there. */
describe("remotion container dependencies", () => {
  it("declares every package imported by the kit source", () => {
    const kitDir = path.join(process.cwd(), "packages/composition-templates/src/kit");
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "containers/remotion-renderer/package.json"), "utf8"));
    const declared = new Set(Object.keys({ ...pkg.dependencies }));
    const missing = new Set<string>();
    for (const file of readdirSync(kitDir)) {
      if (!/\.(ts|tsx)$/.test(file) || /\.test\.(ts|tsx)$/.test(file) || file === "episodeLoad.ts") continue;
      const text = readFileSync(path.join(kitDir, file), "utf8");
      for (const m of text.matchAll(/from\s+"([^".][^"]*)"/g)) {
        const name = m[1].startsWith("@") ? m[1].split("/").slice(0, 2).join("/") : m[1].split("/")[0];
        if (!declared.has(name)) missing.add(`${file}: ${name}`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
