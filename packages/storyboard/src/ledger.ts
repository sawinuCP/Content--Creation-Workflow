import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import type { AssetLedger, AssetRecord } from "@content-workflow/domain-schemas";
import { assertProjectRelative, sha256Buffer, writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";

const LEDGER = "assets/asset-ledger.json";
const MIN_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function loadLedger(projectRoot: string): Promise<AssetLedger> {
  try {
    return JSON.parse(await readFile(path.join(projectRoot, LEDGER), "utf8")) as AssetLedger;
  } catch {
    return { schemaVersion: "1.0", assets: [] };
  }
}

export async function saveLedger(projectRoot: string, ledger: AssetLedger): Promise<string> {
  const json = `${JSON.stringify(ledger, null, 2)}\n`;
  await writeJsonAtomic(path.join(projectRoot, LEDGER), ledger);
  return json;
}

export async function importAsset(
  projectRoot: string,
  input: {
    sourcePath: string;
    license: string;
    source: string;
    kind?: AssetRecord["kind"];
    attribution?: string;
    bytes?: Buffer;
    filename?: string;
  },
): Promise<{ ledger: AssetLedger; asset: AssetRecord }> {
  if (!input.license?.trim()) throw new Error("Asset license is required");
  const ledger = await loadLedger(projectRoot);
  const id = `asset-${String(ledger.assets.length + 1).padStart(3, "0")}`;
  const filename = input.filename ?? path.basename(input.sourcePath);
  const rel = assertProjectRelative(`assets/source/${id}-${filename}`);
  const dest = path.join(projectRoot, rel);
  const bytes = input.bytes ?? (await readFile(input.sourcePath));
  if (!bytes.length) throw new Error("Asset file is empty or corrupt");
  const sha = createHash("sha256").update(bytes).digest("hex");
  const dup = ledger.assets.find((a) => a.sha256 === sha);
  if (dup) return { ledger, asset: dup };
  await writeFileAtomic(dest, bytes);
  const kind = input.kind ?? inferKind(filename);
  if (kind === "video") {
    // Probe happens in caller; reject tiny non-media disguised as video.
    if (bytes.length < 32) throw new Error("Unsupported or non-seekable video asset");
  }
  const asset: AssetRecord = {
    id,
    kind,
    path: rel,
    sha256: sha,
    source: input.source,
    license: input.license.trim(),
    retrievedAt: new Date().toISOString(),
    attribution: input.attribution,
  };
  ledger.assets.push(asset);
  await saveLedger(projectRoot, ledger);
  return { ledger, asset };
}

export async function ensureFallbackGraphic(projectRoot: string, relPath: string): Promise<void> {
  const safe = assertProjectRelative(relPath);
  await writeFileAtomic(path.join(projectRoot, safe), MIN_PNG);
}

function inferKind(filename: string): AssetRecord["kind"] {
  const ext = path.extname(filename).toLowerCase();
  if ([".mp4", ".mov", ".mkv", ".webm"].includes(ext)) return "video";
  if ([".wav", ".mp3", ".aac", ".m4a"].includes(ext)) return "music";
  if ([".ttf", ".otf", ".woff2"].includes(ext)) return "font";
  if ([".png", ".jpg", ".jpeg", ".webp"].includes(ext)) return "image";
  throw new Error(`Unsupported asset type: ${ext || filename}`);
}

export { MIN_PNG, LEDGER };
