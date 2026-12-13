import { createHash } from "node:crypto";
import { open, rename, unlink, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export function sha256Buffer(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Rename with bounded retries. On Windows a concurrent reader/AV scanner can hold the
 * destination briefly, yielding EPERM/EACCES/EBUSY. We never delete the destination first:
 * the rename is the atomic swap that replaces it once the handle is free.
 */
async function renameWithRetry(from: string, to: string): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (err) {
      lastErr = err;
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY" && code !== "EEXIST") break;
      await delay(10 * (attempt + 1));
    }
  }
  // Clean up the temp file, but keep the existing destination intact.
  await unlink(from).catch(() => undefined);
  throw lastErr;
}

export async function writeFileAtomic(filePath: string, contents: string | Buffer): Promise<string> {
  await ensureDir(path.dirname(filePath));
  const data = typeof contents === "string" ? Buffer.from(contents, "utf8") : contents;
  // Unique temp name: pid + time + random guards against two writes in the same millisecond.
  const unique = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
  const tmp = `${filePath}.${unique}.tmp`;
  await writeFile(tmp, data);
  const fh = await open(tmp, "r+");
  try {
    await fh.sync();
  } finally {
    await fh.close();
  }
  await renameWithRetry(tmp, filePath);
  return sha256Buffer(data);
}

export async function writeJsonAtomic(filePath: string, value: unknown): Promise<string> {
  const json = `${JSON.stringify(value, null, 2)}\n`;
  return writeFileAtomic(filePath, json);
}
