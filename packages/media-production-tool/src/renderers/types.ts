import type { MediaProductionMode, ProductionManifest, RendererId } from "@content-workflow/domain-schemas";

export type RendererSize = { width: number; height: number; fps: number };

export type VisualRenderRequest = {
  projectRoot: string;
  manifest: ProductionManifest;
  mode: MediaProductionMode;
  size: RendererSize;
  workDir: string;
  onProgress?: (progress: { value: number; message?: string; frame?: number; totalFrames?: number }) => void;
  signal?: AbortSignal;
};

export type VisualRenderMeta = {
  id: RendererId;
  version: string;
  image?: string;
  imageDigest?: string;
  renderMs: number;
  chromiumVersion?: string;
  warnings: string[];
};

export type VisualRenderResult = {
  videoPath: string;
  meta: VisualRenderMeta;
};

export type RendererAvailability = {
  ok: boolean;
  code?: string;
  reason?: string;
};

export interface VisualRenderer {
  readonly id: RendererId;
  isAvailable(): Promise<RendererAvailability>;
  render(request: VisualRenderRequest): Promise<VisualRenderResult>;
}
