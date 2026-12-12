import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { PreparedJob, RenderJobContract } from "./contract.js";

function safeSegment(value: string, fallback: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[.-]+/, "");
  return cleaned || fallback;
}

function contained(root: string, relative: string): string {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes("..")) {
    throw new Error(`ASSET_PATH_FORBIDDEN: ${relative}`);
  }
  const abs = path.resolve(root, relative);
  const rootWithSep = path.resolve(root) + path.sep;
  if (!abs.startsWith(rootWithSep)) throw new Error(`ASSET_PATH_FORBIDDEN: ${relative}`);
  return abs;
}

/**
 * Copy project assets into the container public directory so Remotion's staticFile() can serve
 * them. The worker never reads outside the mounted project root.
 */
export async function prepareAssets(
  job: RenderJobContract,
  opts: { projectRoot: string; publicDir: string },
): Promise<PreparedJob> {
  const sceneDir = path.join(opts.publicDir, "scenes");
  await mkdir(sceneDir, { recursive: true });
  const scenes = [];
  for (const [index, scene] of job.scenes.entries()) {
    const source = contained(opts.projectRoot, scene.asset);
    const ext = path.extname(source).toLowerCase() || ".bin";
    const name = `${String(index + 1).padStart(3, "0")}-${safeSegment(scene.id, "scene")}${ext}`;
    await copyFile(source, path.join(sceneDir, name));
    scenes.push({ ...scene, staticAsset: `scenes/${name}` });
  }
  return { ...job, scenes };
}
