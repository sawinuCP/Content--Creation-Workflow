import type React from "react";
import { interpolate } from "remotion";
import type { EpisodeMedia } from "./episode.js";

/** Deterministic crop path for locally staged scene media. */
export function mediaFramingStyle(media: EpisodeMedia, localFrame: number, durationFrames: number): React.CSSProperties {
  const start = media.startCrop ?? { x: 0, y: 0, scale: 1 };
  const end = media.endCrop ?? start;
  const lastFrame = Math.max(1, durationFrames - 1);
  const at = (from: number, to: number) => interpolate(localFrame, [0, lastFrame], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const focus = media.focalPoint ?? { x: 0.5, y: 0.5 };
  const blur = media.blurPx ?? 0;
  const overscan = blur > 0 ? 1 + blur / 350 : 1;
  const tone = media.gradePreset === "warm" ? "brightness(1.02) contrast(1.04) saturate(0.96) sepia(0.06)" : media.gradePreset === "cool" ? "brightness(1.01) contrast(1.04) saturate(0.94) hue-rotate(4deg)" : "";
  return {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: `${focus.x * 100}% ${focus.y * 100}%`,
    transformOrigin: `${focus.x * 100}% ${focus.y * 100}%`,
    transform: `translate(${at(start.x, end.x) * 100}%, ${at(start.y, end.y) * 100}%) scale(${at(start.scale, end.scale) * overscan})`,
    ...(blur > 0 || tone ? { filter: [blur > 0 ? `blur(${blur}px)` : "", tone].filter(Boolean).join(" ") } : {}),
  };
}

export function mediaWashGradient(paper: string, opacity: number): string {
  const edge = Math.round(opacity * 255).toString(16).padStart(2, "0");
  const middle = Math.round(opacity * 0.5 * 255).toString(16).padStart(2, "0");
  return `linear-gradient(to bottom, ${paper}${edge} 0%, ${paper}${middle} 40%, ${paper}${edge} 100%)`;
}
