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
async function loadThemeZones(): Promise<{ topPx: number; bottomPx: number; leftPx: number; rightPx: number }> {
  // Fail loudly when the theme is missing or invalid: the repo's
  // config/theme.json is the only source of layout numbers, so there is no
  // hardcoded fallback. Project roots do not carry their own config.
  const { theme } = await loadV3Configs();
  return {
    topPx: theme.safeZones.topPx,
    bottomPx: theme.safeZones.bottomPx,
    leftPx: theme.safeZones.leftPx,
    rightPx: theme.safeZones.rightPx,
  };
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
      const themeZones = await loadThemeZones();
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
