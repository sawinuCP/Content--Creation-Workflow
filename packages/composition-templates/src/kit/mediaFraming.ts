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
  return {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: `${focus.x * 100}% ${focus.y * 100}%`,
    transformOrigin: `${focus.x * 100}% ${focus.y * 100}%`,
    transform: `translate(${at(start.x, end.x) * 100}%, ${at(start.y, end.y) * 100}%) scale(${at(start.scale, end.scale)})`,
  };
}
