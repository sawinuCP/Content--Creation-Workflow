import { access, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { REMOTION_CONTRACT_VERSION } from "@content-workflow/composition-templates";

export const REQUIRED_OUTPUT = [
  "output/final.mp4",
  "output/final.srt",
  "output/cover.png",
  "output/transcript.txt",
  "output/credits.md",
  "output/asset-ledger.json",
  "output/compliance-checklist.md",
  "output/manifest.json",
  "output/qc-report.json",
] as const;

export type InventoryItem = { path: string; present: boolean; bytes?: number; sha256?: string };

export async function scanInventory(projectRoot: string): Promise<InventoryItem[]> {
  const items: InventoryItem[] = [];
  for (const rel of REQUIRED_OUTPUT) {
    const abs = path.join(projectRoot, rel);
    try {
      await access(abs);
      const st = await stat(abs);
      const buf = await readFile(abs);
      items.push({
        path: rel,
        present: true,
        bytes: st.size,
        sha256: createHash("sha256").update(buf).digest("hex"),
      });
    } catch {
      items.push({ path: rel, present: false });
    }
  }
  return items;
}

export async function writeReproducibilityManifest(
  projectRoot: string,
  extra: { ffmpegVersion?: string; ffprobeVersion?: string },
): Promise<Record<string, unknown>> {
  const inventory = await scanInventory(projectRoot);
  const checksums: Record<string, string> = {};
  for (const item of inventory) {
    if (item.sha256) checksums[item.path] = item.sha256;
  }
  const manifest = {
    schemaVersion: "1.0",
    remotionContractVersion: REMOTION_CONTRACT_VERSION,
    node: process.version,
    ffmpegVersion: extra.ffmpegVersion ?? "",
    ffprobeVersion: extra.ffprobeVersion ?? "",
    checksums,
    createdAt: new Date().toISOString(),
  };
  return manifest;
}

export async function listOutputDir(projectRoot: string): Promise<string[]> {
  try {
    return await readdir(path.join(projectRoot, "output"));
  } catch {
    return [];
  }
}
