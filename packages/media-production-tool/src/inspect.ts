import { readFile } from "node:fs/promises";
import path from "node:path";
import { resolveContained } from "@content-workflow/local-storage";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { runProcess } from "./runner.js";

export type AssetProbe = {
  path: string;
  format?: string;
  durationMs?: number;
  width?: number;
  height?: number;
  codec?: string;
};

export async function inspectAssets(
  ffprobePath: string,
  projectRoot: string,
  manifest: ProductionManifest,
): Promise<{ probes: AssetProbe[]; errors: string[] }> {
  const errors: string[] = [];
  const probes: AssetProbe[] = [];
  const paths = [...manifest.scenes.map((s) => s.asset), manifest.audio.narration];
  if (manifest.audio.music) paths.push(manifest.audio.music);
  if (manifest.audio.sfx) paths.push(...manifest.audio.sfx);
  for (const rel of paths) {
    const abs = resolveContained(projectRoot, rel);
    const ext = path.extname(abs).toLowerCase();
    if ([".png", ".jpg", ".jpeg", ".webp", ".wav", ".mp4"].includes(ext)) {
      const head = await readFile(abs).catch(() => Buffer.alloc(0));
      if (head.length < 12) {
        errors.push(`Corrupt or unsupported media: ${rel}`);
        continue;
      }
      if (ext === ".png" && head.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
        errors.push(`Corrupt or unsupported media: ${rel}`);
        continue;
      }
    }
    try {
      const { stdout } = await runProcess(ffprobePath, [
        "-v",
        "error",
        "-show_entries",
        "format=duration,format_name:stream=codec_name,width,height,codec_type",
        "-of",
        "json",
        abs,
      ], { timeoutMs: 20_000 });
      const parsed = JSON.parse(stdout) as {
        format?: { duration?: string; format_name?: string };
        streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>;
      };
      const durationMs = parsed.format?.duration ? Math.round(Number(parsed.format.duration) * 1000) : undefined;
      const video = parsed.streams?.find((s) => s.codec_type === "video");
      probes.push({
        path: rel,
        format: parsed.format?.format_name,
        durationMs,
        width: video?.width,
        height: video?.height,
        codec: video?.codec_name ?? parsed.streams?.[0]?.codec_name,
      });
      if (!parsed.format?.format_name) errors.push(`Unreadable media: ${rel}`);
    } catch {
      errors.push(`Corrupt or unsupported media: ${rel}`);
    }
  }
  return { probes, errors };
}
