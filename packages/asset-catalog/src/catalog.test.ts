import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { dhashFromGray, hamming, importToCatalog } from "./index.js";

afterEach(() => {
  delete process.env.CONTENT_WORKFLOW_ASSET_CATALOG;
});

describe("asset catalog", () => {
  it("is disabled by default", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-cat-"));
    await expect(importToCatalog({ contentRoot: root, absFile: "x.png", tags: [], license: "CC0" })).rejects.toThrow(
      /ASSET_CATALOG_DISABLED/,
    );
  });

  it("imports a file, tags it, and detects exact duplicates", async () => {
    process.env.CONTENT_WORKFLOW_ASSET_CATALOG = "1";
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-cat-"));
    const png = path.join(root, "red.png");
    spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=32x32:d=1", "-frames:v", "1", png], { encoding: "utf8" });
    const first = await importToCatalog({ contentRoot: root, absFile: png, tags: ["hook"], license: "CC0" });
    expect(first.catalog.assets[0].tags).toContain("hook");
    expect(first.duplicateOf).toBeUndefined();
    const dup = await importToCatalog({ contentRoot: root, absFile: png, tags: ["hook"], license: "CC0" });
    expect(dup.duplicateOf).toBe(first.catalog.assets[0].id);
  });

  it("hamming distance is zero for identical dHash", () => {
    const hash = dhashFromGray(Buffer.alloc(72, 40), 9, 8);
    expect(hamming(hash, hash)).toBe(0);
  });
});
