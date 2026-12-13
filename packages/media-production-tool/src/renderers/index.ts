import type { RendererId } from "@content-workflow/domain-schemas";
import { createFfmpegRenderer } from "./ffmpeg.js";
import { createRemotionDockerRenderer, type RemotionRendererOptions } from "./remotion-docker.js";
import type { VisualRenderer } from "./types.js";

export type RendererSelectionConfig = {
  renderer?: RendererId;
  ffmpegPath: string;
  remotion?: RemotionRendererOptions;
};

export function selectRenderer(cfg: RendererSelectionConfig): VisualRenderer {
  if (cfg.renderer === "remotion-docker") {
    if (!cfg.remotion?.image) {
      throw new Error("Remotion renderer selected but no renderer.remotion.image is configured");
    }
    return createRemotionDockerRenderer(cfg.remotion);
  }
  return createFfmpegRenderer({ ffmpegPath: cfg.ffmpegPath });
}

export type {
  RendererAvailability,
  RendererSize,
  VisualRenderMeta,
  VisualRenderRequest,
  VisualRenderResult,
  VisualRenderer,
} from "./types.js";
export { createFfmpegRenderer } from "./ffmpeg.js";
export {
  createRemotionDockerRenderer,
  dockerRunArgs as remotionDockerRunArgs,
  imageRefCandidates,
  remotionImageRef,
  RendererEnvironmentError,
  REMOTION_RENDERER_VERSION,
  type RemotionRendererOptions,
} from "./remotion-docker.js";
