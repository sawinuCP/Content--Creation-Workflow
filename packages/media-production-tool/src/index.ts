export { produceShortVideo, type ProduceConfig } from "./produce.js";
export { assertSafeArg, runProcess, ProcessRunnerError } from "./runner.js";
export { validateProductionManifest, loadManifestFile } from "./validate-manifest.js";
export { extractFrame, extractFramePpm, sceneVideoFilter } from "./compose.js";
export { musicMixFilter, audioMixFilter, type AudioMixOptions } from "./mix.js";
export {
  speechIntervalsFromSilencedetect,
  detectSpeechIntervals,
  duckGainForDepthDb,
  duckVolumeExpression,
  duckVolumeFilter,
  gapIntervals,
  rmsDbOverIntervals,
  measureDuckDepthDb,
  type Interval,
} from "./audioDucking.js";
export { decodePcm16Wav, type PcmWav } from "./wav.js";
export { assertPlateColor, readPpmAverage } from "./golden.js";
export { normalizeManifestAssets } from "./normalize.js";
export {
  selectRenderer,
  createFfmpegRenderer,
  createRemotionDockerRenderer,
  remotionDockerRunArgs,
  remotionImageRef,
  RendererEnvironmentError,
  REMOTION_RENDERER_VERSION,
  type RendererSelectionConfig,
  type RendererSize,
  type VisualRenderMeta,
  type VisualRenderRequest,
  type VisualRenderResult,
  type VisualRenderer,
} from "./renderers/index.js";
