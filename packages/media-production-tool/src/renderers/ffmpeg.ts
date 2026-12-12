import { composeVisual } from "../compose.js";
import { normalizeManifestAssets } from "../normalize.js";
import type { VisualRenderRequest, VisualRenderResult, VisualRenderer } from "./types.js";
import { loadV3Configs } from "@content-workflow/shorts-v3";

export type FfmpegRendererOptions = {
  ffmpegPath: string;
};

/**
 * Default renderer. Preserves the original behavior exactly: normalize the manifest assets,
 * then compose clips + overlays with the pinned host FFmpeg.
 */
async function loadThemeZones(projectRoot: string): Promise<{ topPx: number; bottomPx: number; leftPx: number; rightPx: number }> {
  try {
    const { theme } = await loadV3Configs(projectRoot);
    return {
      topPx: theme.safeZones.topPx,
      bottomPx: theme.safeZones.bottomPx,
      leftPx: theme.safeZones.leftPx,
      rightPx: theme.safeZones.rightPx,
    };
  } catch {
    // Fallback to FFmpeg default if theme.json is missing or invalid
    return { topPx: 290, bottomPx: 420, leftPx: 60, rightPx: 130 };
  }
}

export function createFfmpegRenderer(options: FfmpegRendererOptions): VisualRenderer {
  return {
    id: "ffmpeg",
    async isAvailable() {
      return { ok: true };
    },
    async render(request: VisualRenderRequest): Promise<VisualRenderResult> {
      const started = Date.now();
      const warnings: string[] = [];
      const total = request.manifest.scenes.length;
      request.onProgress?.({ value: 0, message: "normalize-assets" });
      const themeZones = await loadThemeZones(request.projectRoot);
      const composed = await normalizeManifestAssets(options.ffmpegPath, request.projectRoot, request.manifest, request.size);
      request.onProgress?.({ value: 0.1, message: "compose-visual", totalFrames: total });
      const videoPath = await composeVisual(options.ffmpegPath, request.projectRoot, composed, request.size, request.workDir, themeZones);
      request.onProgress?.({ value: 1, message: "visual-ready", frame: total, totalFrames: total });
      return {
        videoPath,
        meta: {
          id: "ffmpeg",
          version: "ffmpeg-filtergraph",
          renderMs: Date.now() - started,
          warnings,
        },
      };
    },
  };
}
