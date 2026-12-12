import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RendererId } from "@content-workflow/domain-schemas";

export type RemotionRendererConfig = {
  image: string;
  imageDigest?: string;
  cpus?: string;
  memory?: string;
  shmSize?: string;
  concurrency?: number;
  timeoutMs?: number;
};

export type RendererConfig = {
  default: RendererId;
  remotion: RemotionRendererConfig;
};

export type AppConfig = {
  root: string;
  bindAddress: string;
  port: number;
  budgetUsd: number;
  targetDurationMs: { min: number; max: number; toleranceMs: number };
  ffmpegPath: string;
  ffprobePath: string;
  pythonPath: string;
  renderer: RendererConfig;
};

export const DEFAULT_RENDERER: RendererConfig = {
  default: "ffmpeg",
  remotion: {
    image: "content-workflow/remotion-renderer:4.0.548",
    imageDigest: "",
    cpus: "3",
    memory: "4g",
    shmSize: "1g",
    concurrency: 2,
    timeoutMs: 1_800_000,
  },
};

export function resolveRendererId(value: string | undefined): RendererId | undefined {
  if (value === "ffmpeg") return "ffmpeg";
  if (value === "remotion" || value === "remotion-docker") return "remotion-docker";
  return undefined;
}

/**
 * Effective default renderer:
 * 1. `CONTENT_WORKFLOW_RENDERER=ffmpeg|remotion` (explicit override),
 * 2. `CONTENT_WORKFLOW_REMOTION=1` enables Remotion; `=0` forces FFmpeg,
 * 3. otherwise the project config default.
 */
function envRendererDefault(): RendererId | undefined {
  const explicit = resolveRendererId(process.env.CONTENT_WORKFLOW_RENDERER);
  if (explicit) return explicit;
  const flag = process.env.CONTENT_WORKFLOW_REMOTION;
  if (flag === "1") return "remotion-docker";
  if (flag === "0") return "ffmpeg";
  return undefined;
}

export function repoRootFromHere(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "..", "..", "..");
}

export async function loadAppConfig(explicitRoot?: string): Promise<AppConfig> {
  const repoRoot = repoRootFromHere();
  const examplePath = path.join(repoRoot, "config", "app.example.json");
  const raw = JSON.parse(await readFile(examplePath, "utf8")) as AppConfig;
  const envRoot = process.env.CONTENT_WORKFLOW_ROOT;
  const root = path.resolve(explicitRoot ?? envRoot ?? path.join(repoRoot, raw.root));
  if (raw.bindAddress && raw.bindAddress !== "127.0.0.1") {
    throw new Error("bindAddress must be 127.0.0.1 for the local-only UI");
  }
  const fileRenderer = raw.renderer ?? DEFAULT_RENDERER;
  const renderer: RendererConfig = {
    default: envRendererDefault() ?? resolveRendererId(fileRenderer.default) ?? "ffmpeg",
    remotion: { ...DEFAULT_RENDERER.remotion, ...(fileRenderer.remotion ?? {}) },
  };
  return {
    ...raw,
    root,
    ffmpegPath: process.env.FFMPEG_PATH ?? raw.ffmpegPath,
    ffprobePath: process.env.FFPROBE_PATH ?? raw.ffprobePath,
    pythonPath: process.env.PYTHON_PATH ?? raw.pythonPath,
    renderer,
  };
}

export function requireAnthropicKey(): string {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    throw new Error("ANTHROPIC_API_KEY is not set. No project files were changed.");
  }
  return key;
}
