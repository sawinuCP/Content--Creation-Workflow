import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { assertProjectRelative, PathSafetyError } from "@content-workflow/local-storage";

async function sha256Path(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
}

export function archivesRoot(contentRoot: string): string {
  return path.join(contentRoot, "archives");
}

export async function archiveProject(opts: {
  contentRoot: string;
  projectId: string;
  projectRoot: string;
}): Promise<{ archiveDir: string; checksums: Record<string, string> }> {
  const id = assertProjectRelative(opts.projectId);
  const stamp = new Date().toISOString().replaceAll(":", "").replaceAll(".", "");
  const dest = path.join(archivesRoot(opts.contentRoot), `${id}-${stamp}`);
  await mkdir(dest, { recursive: true });
  await cp(opts.projectRoot, dest, {
    recursive: true,
    filter: (src) => !src.replaceAll("\\", "/").includes("/temp/") && path.basename(src) !== "temp",
  });
  const checksums = await checksumTree(dest);
  return { archiveDir: dest, checksums };
}

export async function restoreProject(opts: {
  contentRoot: string;
  archiveDir: string;
  projectId: string;
}): Promise<string> {
  const id = assertProjectRelative(opts.projectId);
  const from = assertArchivePath(opts.contentRoot, opts.archiveDir);
  const dest = path.join(opts.contentRoot, "projects", id);
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(from, dest, { recursive: true });
  return dest;
}

/** Move the live project aside. Sources are preserved under archives/trash. */
export async function softDeleteProject(opts: {
  contentRoot: string;
  projectId: string;
  projectRoot: string;
}): Promise<string> {
  const id = assertProjectRelative(opts.projectId);
  const dest = path.join(archivesRoot(opts.contentRoot), "trash", `${id}-${Date.now()}`);
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(opts.projectRoot, dest, { recursive: true });
  await rm(opts.projectRoot, { recursive: true, force: true });
  return dest;
}

export async function cleanupTemp(projectRoot: string): Promise<void> {
  await rm(path.join(projectRoot, "temp"), { recursive: true, force: true });
  await mkdir(path.join(projectRoot, "temp"), { recursive: true });
}

export async function checksumTree(root: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  async function walk(dir: string, rel: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(abs, nextRel);
      else if (entry.isFile()) out[nextRel.replaceAll("\\", "/")] = await sha256Path(abs);
    }
  }
  await walk(root, "");
  return out;
}

export function assertArchivePath(contentRoot: string, archiveDir: string): string {
  const root = path.resolve(contentRoot);
  const resolved = path.isAbsolute(archiveDir) ? path.resolve(archiveDir) : path.resolve(root, archiveDir);
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new PathSafetyError("Archive path escapes content root");
  }
  return resolved;
}

export async function preflightDisk(dir: string, minFreeBytes: number): Promise<void> {
  const { statfs } = await import("node:fs/promises");
  const info = await statfs(dir);
  const free = Number(info.bavail) * Number(info.bsize);
  if (free < minFreeBytes) {
    throw new Error(`Insufficient disk space (${Math.round(free / 1e6)} MB free)`);
  }
}

export async function dirExists(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}
