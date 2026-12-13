export const CONTRACT_VERSION = "4.0.548";

export type SceneContract = {
  id: string;
  startMs: number;
  endMs: number;
  /** Project-relative asset path; prepare-assets maps it to a staticFile() path. */
  asset: string;
  fit: "cover" | "contain";
  motion: string;
  overlayText: string;
  transitionOut: string;
};

export type RenderJobContract = {
  schemaVersion: "1.0";
  contractVersion: string;
  projectRoot: string;
  outputPath: string;
  mode: "preview" | "final" | "validate-only";
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  captionStyle: string;
  scenes: SceneContract[];
  /** When present, the job renders the Episode D kit instead of image scenes. */
  episodeSpec?: unknown;
};

export type PreparedScene = SceneContract & {
  staticAsset: string;
};

export type PreparedJob = Omit<RenderJobContract, "scenes"> & {
  scenes: PreparedScene[];
};
