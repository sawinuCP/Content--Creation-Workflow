import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const UNSAFE_ARG = /[;&|`$<>\n\r]/;

export class ProcessRunnerError extends Error {
  constructor(
    message: string,
    readonly code = "process_failed",
    readonly stderr = "",
  ) {
    super(message);
    this.name = "ProcessRunnerError";
  }
}

export function assertSafeArg(arg: string, opts?: { allowFilterGraph?: boolean }): void {
  if (!arg) throw new ProcessRunnerError("Empty process argument rejected", "unsafe_arg");
  if (opts?.allowFilterGraph) {
    if (/[\n\r\0]/.test(arg) || /`|\$\(/.test(arg)) {
      throw new ProcessRunnerError("Shell metacharacters are not allowed in process arguments", "unsafe_arg");
    }
    return;
  }
  if (UNSAFE_ARG.test(arg)) {
    throw new ProcessRunnerError("Shell metacharacters are not allowed in process arguments", "unsafe_arg");
  }
}

export async function runProcess(
  bin: string,
  args: string[],
  opts?: { timeoutMs?: number; cwd?: string; allowFilterGraph?: boolean },
): Promise<{ stdout: string; stderr: string }> {
  assertSafeArg(bin);
  for (const arg of args) assertSafeArg(arg, { allowFilterGraph: opts?.allowFilterGraph });
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd: opts?.cwd,
      windowsHide: true,
      shell: false,
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new ProcessRunnerError(`${bin} timed out`, "timeout", stderr));
    }, opts?.timeoutMs ?? 120_000);
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new ProcessRunnerError(String(err), "spawn_error"));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else {
        const tail = (stderr || stdout).slice(-1800);
        reject(new ProcessRunnerError(`${bin} exited ${code}: ${tail}`, "process_failed", stderr));
      }
    });
  });
}

export async function toolVersion(bin: string): Promise<string> {
  const { stdout, stderr } = await runProcess(bin, ["-hide_banner", "-version"], { timeoutMs: 15_000 });
  const text = `${stdout}\n${stderr}`;
  const line = text.split(/\r?\n/).find((l) => l.trim()) ?? bin;
  return line.trim().slice(0, 180);
}

export async function sha256File(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}
