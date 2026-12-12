import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadFeatureFlags, writeJsonAtomic } from "@content-workflow/local-storage";

export type CatalogEntry = {
  id: string;
  path: string;
  tags: string[];
  license: string;
  sha256: string;
  dhash?: string;
};

export type AssetCatalog = { schemaVersion: "1.0"; assets: CatalogEntry[] };

export function catalogPath(contentRoot: string): string {
  return path.join(contentRoot, "shared-assets", "catalog.json");
}

export async function loadCatalog(contentRoot: string): Promise<AssetCatalog> {
  try {
    return JSON.parse(await readFile(catalogPath(contentRoot), "utf8")) as AssetCatalog;
  } catch {
    return { schemaVersion: "1.0", assets: [] };
  }
}

export function dhashFromGray(bytes: Buffer, width: number, height: number): string {
  const bits: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const left = bytes[y * width + x] ?? 0;
      const right = bytes[y * width + x + 1] ?? 0;
      bits.push(left > right ? 1 : 0);
    }
  }
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    const nibble = (bits[i] << 3) | ((bits[i + 1] ?? 0) << 2) | ((bits[i + 2] ?? 0) << 1) | (bits[i + 3] ?? 0);
    hex += nibble.toString(16);
  }
  return hex;
}

export function hamming(a: string, b: string): number {
  const n = Math.max(a.length, b.length);
  let d = 0;
  for (let i = 0; i < n; i++) if ((a[i] ?? "") !== (b[i] ?? "")) d += 1;
  return d;
}

export function perceptualHashFile(ffmpegPath: string, filePath: string): string | undefined {
  const result = spawnSync(
    ffmpegPath,
    ["-y", "-i", filePath, "-vf", "format=gray,scale=9:8", "-f", "rawvideo", "-"],
    { encoding: "buffer", maxBuffer: 1024 * 1024 },
  );
  if (result.status !== 0 || !result.stdout || result.stdout.length < 72) return undefined;
  return dhashFromGray(result.stdout.subarray(0, 72), 9, 8);
}

export async function importToCatalog(opts: {
  contentRoot: string;
  absFile: string;
  tags: string[];
  license: string;
  ffmpegPath?: string;
}): Promise<{ catalog: AssetCatalog; duplicateOf?: string }> {
  if (!(await loadFeatureFlags()).assetCatalog) throw new Error("ASSET_CATALOG_DISABLED");
  const buf = await readFile(opts.absFile);
  const sha256 = createHash("sha256").update(buf).digest("hex");
  const catalog = await loadCatalog(opts.contentRoot);
  const exact = catalog.assets.find((a) => a.sha256 === sha256);
  if (exact) return { catalog, duplicateOf: exact.id };
  const dhash = perceptualHashFile(opts.ffmpegPath ?? "ffmpeg", opts.absFile);
  if (dhash) {
    const near = catalog.assets.find((a) => a.dhash && hamming(a.dhash, dhash) <= 5);
    if (near) return { catalog, duplicateOf: near.id };
  }
  const id = `cat-${String(catalog.assets.length + 1).padStart(3, "0")}`;
  const destRel = path.join("shared-assets", "files", `${id}${path.extname(opts.absFile) || ".bin"}`);
  await mkdir(path.join(opts.contentRoot, "shared-assets", "files"), { recursive: true });
  await writeFile(path.join(opts.contentRoot, destRel), buf);
  catalog.assets.push({
    id,
    path: destRel.replaceAll("\\", "/"),
    tags: opts.tags,
    license: opts.license,
    sha256,
    dhash,
  });
  await writeJsonAtomic(catalogPath(opts.contentRoot), catalog);
  return { catalog };
}
