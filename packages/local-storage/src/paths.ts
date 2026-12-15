import path from "node:path";
import { realpath, lstat } from "node:fs/promises";

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

export class PathSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PathSafetyError";
  }
}

export function sanitizeSegment(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new PathSafetyError("Empty path segment");
  if (WINDOWS_RESERVED.test(trimmed)) {
    throw new PathSafetyError(`Reserved filename: ${name}`);
  }
// eslint-disable-next-line no-control-regex
  if (/[<>:"|?*\u0000-\u001f]/.test(trimmed)) {
    throw new PathSafetyError(`Illegal characters in filename: ${name}`);
  }
  if (trimmed.endsWith(".") || trimmed.endsWith(" ")) {
    throw new PathSafetyError(`Illegal trailing character in filename: ${name}`);
  }
  if (trimmed === "." || trimmed === "..") {
    throw new PathSafetyError("Parent traversal is forbidden");
  }
  return trimmed;
}

export function assertProjectRelative(input: string): string {
  if (!input || typeof input !== "string") {
    throw new PathSafetyError("Path is required");
  }
  const normalized = input.replaceAll("\\", "/");
  if (path.posix.isAbsolute(normalized) || path.win32.isAbsolute(input)) {
    throw new PathSafetyError("Absolute paths are forbidden");
  }
  if (normalized.includes("://") || normalized.startsWith("//")) {
    throw new PathSafetyError("URI and UNC paths are forbidden");
  }
  const parts = normalized.split("/").filter((p) => p.length > 0);
  if (parts.length === 0) throw new PathSafetyError("Empty path");
  return parts.map(sanitizeSegment).join("/");
}

export function resolveContained(root: string, relativePath: string): string {
  const rel = assertProjectRelative(relativePath);
  const rootAbs = path.resolve(root);
  const resolved = path.resolve(rootAbs, ...rel.split("/"));
  const relToRoot = path.relative(rootAbs, resolved);
  if (relToRoot.startsWith("..") || path.isAbsolute(relToRoot)) {
    throw new PathSafetyError("Resolved path escapes project root");
  }
  return resolved;
}

export async function assertContainedRealpath(root: string, absolutePath: string): Promise<string> {
  const rootAbs = path.resolve(root);
  let rootReal = rootAbs;
  try {
    rootReal = await realpath(rootAbs);
  } catch {
    rootReal = rootAbs;
  }

  const stat = await lstat(absolutePath).catch(() => undefined);
  if (stat?.isSymbolicLink()) {
    throw new PathSafetyError("Symlinks and reparse points are not allowed inside projects");
  }

  let targetReal = absolutePath;
  try {
    targetReal = await realpath(absolutePath);
  } catch {
    targetReal = path.resolve(absolutePath);
  }

  const rel = path.relative(rootReal, targetReal);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new PathSafetyError("Real path escapes project root");
  }
  return targetReal;
}
