import path from "node:path";
import { mkdir } from "node:fs/promises";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { resolveContained } from "@content-workflow/local-storage";
import { runProcess } from "./runner.js";

export async function normalizeManifestAssets(
  ffmpegPath: string,
  projectRoot: string,
  manifest: ProductionManifest,
  size: { width: number; height: number; fps: number },
): Promise<ProductionManifest> {
  const dir = path.join(projectRoot, "assets", "normalized");
  await mkdir(dir, { recursive: true });
  const scenes = [];
  for (const [i, scene] of manifest.scenes.entries()) {
    const src = resolveContained(projectRoot, scene.asset);
    const ext = path.extname(src).toLowerCase();
    const isStill = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);
    const outRel = `assets/normalized/scene-${String(i + 1).padStart(2, "0")}${isStill ? ".png" : ".mp4"}`;
    const outAbs = path.join(projectRoot, outRel);
    const vf =
      scene.fit === "contain"
        ? `scale=${size.width}:${size.height}:force_original_aspect_ratio=decrease,pad=${size.width}:${size.height}:(ow-iw)/2:(oh-ih)/2,setsar=1`
        : `scale=${size.width}:${size.height}:force_original_aspect_ratio=increase,crop=${size.width}:${size.height},setsar=1`;
    if (isStill) {
      await runProcess(ffmpegPath, ["-y", "-i", src, "-vf", vf, "-frames:v", "1", outAbs], { timeoutMs: 30_000 });
    } else {
      await runProcess(
        ffmpegPath,
        ["-y", "-i", src, "-vf", `${vf},fps=${size.fps}`, "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast", outAbs],
        { timeoutMs: 90_000 },
      );
    }
    scenes.push({ ...scene, asset: outRel });
  }
  return { ...manifest, scenes };
}
