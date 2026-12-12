/** Visual contract aligned with Remotion 4.0.548 composition props. Rendered by the FFmpeg compositor. */

export const REMOTION_CONTRACT_VERSION = "4.0.548";

export const FINAL_SIZE = { width: 1080, height: 1920, fps: 30 } as const;
export const PREVIEW_SIZE = { width: 540, height: 960, fps: 30 } as const;

/** Captions/overlays stay in the central 80% width and 12%–82% height. */
export const SAFE_AREA = {
  topPct: 0.12,
  bottomPct: 0.18,
  sidePct: 0.08,
} as const;

export type CaptionStyleId = "bold-centered-safe" | "type-forward" | "lower-third-safe";

export function canvasForMode(mode: "preview" | "final"): { width: number; height: number; fps: number } {
  return mode === "preview" ? PREVIEW_SIZE : FINAL_SIZE;
}

export function captionMarginV(height: number): number {
  return Math.round(height * SAFE_AREA.bottomPct);
}

export function captionFontSize(height: number, style: string): number {
  const base = height >= 1920 ? 64 : 32;
  if (style === "type-forward") return Math.round(base * 1.15);
  if (style === "lower-third-safe") return Math.round(base * 0.85);
  return base;
}

export function motionScale(motion: string): number {
  if (motion === "snap-zoom") return 1.12;
  if (motion === "slow-push-in") return 1.08;
  return 1;
}
