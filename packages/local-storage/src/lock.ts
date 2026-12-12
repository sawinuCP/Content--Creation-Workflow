import { mkdir, open, unlink, stat } from "node:fs/promises";
import path from "node:path";

const STALE_MS = 60_000;

export class LockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LockError";
  }
}

export async function withProjectLock<T>(projectRoot: string, fn: () => Promise<T>): Promise<T> {
  const lockPath = path.join(projectRoot, ".project.lock");
  await mkdir(projectRoot, { recursive: true });
  const handle = await acquire(lockPath);
  try {
    return await fn();
  } finally {
    await handle.close().catch(() => undefined);
    await unlink(lockPath).catch(() => undefined);
  }
}

async function acquire(lockPath: string) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      return await open(lockPath, "wx");
    } catch {
      try {
        const info = await stat(lockPath);
        if (Date.now() - info.mtimeMs > STALE_MS) {
          await unlink(lockPath).catch(() => undefined);
          continue;
        }
      } catch {
        continue;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  throw new LockError(`Could not acquire project lock: ${lockPath}`);
}
