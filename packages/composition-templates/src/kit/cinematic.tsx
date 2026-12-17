import React from "react";
import { color, type KitTheme } from "./theme.js";

export const LOOK_IDS = ["clean", "cinematic"] as const;
export type LookId = (typeof LOOK_IDS)[number];

/** Slow camera push over a scene: scale 1 -> 1.045 with a small drift. Returns a CSS transform fragment. */
export function cameraPush(localFrame: number, sceneFrames: number, seedPhase: number): { scale: number; x: number; y: number } {
  const t = Math.min(1, Math.max(0, localFrame / Math.max(1, sceneFrames)));
  const eased = t * t * (3 - 2 * t);
  const dir = seedPhase % 2 === 0 ? 1 : -1;
  return { scale: 1 + 0.045 * eased, x: dir * 14 * eased, y: -10 * eased };
}

/** Vignette, soft light leak and film grain. Everything is derived from theme colours; it sits above the picture and below captions. */
export function CinematicLayer(props: { theme: KitTheme; frame: number; seedPhase: number }) {
  const ink = color(props.theme, "ink");
  const warm = color(props.theme, "highlight");
  // The leak slides across the frame slowly; 0.5 opacity at most.
  const leakX = -30 + ((props.frame * 0.35 + props.seedPhase * 40) % 160);
  const grainSeed = props.frame % 6;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at 50% 45%, transparent 52%, color-mix(in srgb, ${ink} 34%, transparent) 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "-10%",
          bottom: "-10%",
          width: "55%",
          left: `${leakX - 30}%`,
          background: `linear-gradient(100deg, transparent 0%, color-mix(in srgb, ${warm} 22%, transparent) 50%, transparent 100%)`,
          mixBlendMode: "soft-light",
        }}
      />
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "multiply" }}>
        <filter id={`grain-${grainSeed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={grainSeed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain-${grainSeed})`} />
      </svg>
    </div>
  );
}
