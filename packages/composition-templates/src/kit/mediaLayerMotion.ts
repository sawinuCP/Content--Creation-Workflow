import type React from "react";
import { interpolate } from "remotion";
import type { EpisodeMediaLayer } from "./episode.js";

/** A transparent full-frame image moves independently from the backdrop. */
export function mediaLayerStyle(layer: EpisodeMediaLayer, localFrame: number, durationFrames: number): React.CSSProperties {
  const start = layer.startTransform ?? { x: 0, y: 0, scale: 1 };
  const end = layer.endTransform ?? start;
  const last = Math.max(1, durationFrames - 1);
  const at = (from: number, to: number) => interpolate(localFrame, [0, last], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return {
    position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "fill",
    opacity: layer.opacity ?? 1,
    transformOrigin: "50% 50%",
    transform: `translate(${at(start.x, end.x) * 100}%, ${at(start.y, end.y) * 100}%) scale(${at(start.scale, end.scale)})`,
  };
}
