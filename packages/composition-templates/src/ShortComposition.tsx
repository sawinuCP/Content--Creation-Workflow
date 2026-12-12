/**
 * Remotion 4.0.548 composition contract (visual grammar only).
 * Frames are produced by the FFmpeg compositor in @content-workflow/media-production-tool
 * so this machine keeps a single media binary (gyan.dev FFmpeg) and does not download Chromium.
 */
export { type ShortCompositionProps, propsFromManifest } from "./remotion-contract.js";
export { canvasForMode, SAFE_AREA, REMOTION_CONTRACT_VERSION } from "./layout.js";
