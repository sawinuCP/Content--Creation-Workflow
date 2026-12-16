/**
 * Scene framing devices studied from the reference grammar: a white circle
 * "stage" behind the character, and an empty speech bubble reserved for copy.
 *
 * Both are pure SVG built only from theme colours, sit behind the scene
 * components, stay above the caption band, and clear the top/left margins that
 * the frame QC samples. They carry no text: copy is always added by the edit or
 * by the scene components on top.
 */

import React from "react";
import type { EpisodeBox } from "./episodeLayout.js";
import type { FramingId, ResolvedScene } from "./episode.js";
import { organicAmp } from "./noise.js";
import { color, parseHex, type KitTheme } from "./theme.js";

const W = 1080;
const H = 1920;
/** Keep framing above the caption band (62% of 1920 is ~1190). */
const FRAMING_BOTTOM = 1180;

/** Mix two #rrggbb colours; t=0 gives a, t=1 gives b. Mirrors settings.mixHex without importing it (avoids a cycle). */
function mix(a: string, b: string, t: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  const to = (p: number, q: number) => Math.round(p + (q - p) * k).toString(16).padStart(2, "0");
  return `#${to(x.r, y.r)}${to(x.g, y.g)}${to(x.b, y.b)}`;
}

export interface FramingGeometry {
  cx: number;
  cy: number;
  radius: number;
  bubble: { left: number; top: number; width: number; height: number };
  /** SVG path for the bubble tail (pointing down-right). */
  tail: string;
}

/** Geometry for a framing device. Anchors to the character box when there is one, else the canvas. */
export function framingGeometry(kind: Exclude<FramingId, "none">, characterBox?: EpisodeBox): FramingGeometry {
  const cx = characterBox ? (characterBox.left + characterBox.right) / 2 : 540;
  const cy = characterBox ? characterBox.top + (characterBox.bottom - characterBox.top) * 0.42 : 740;
  const rawRadius = characterBox
    ? Math.min((characterBox.right - characterBox.left) * 0.62, (characterBox.bottom - characterBox.top) * 0.42)
    : 330;
  // Clamp so the circle never crosses the top margin or the caption band.
  const maxRadius = Math.min(cy - 60, FRAMING_BOTTOM - cy);
  const radius = Math.max(0, Math.min(rawRadius, maxRadius));

  const desiredRight = characterBox ? Math.min(620, characterBox.left + 10) : 700;
  const left = characterBox ? Math.max(120, desiredRight - 520) : 180;
  const right = Math.max(left + 300, desiredRight);
  const top = characterBox ? Math.max(300, characterBox.top - 20) : 380;
  const width = right - left;
  const height = 360;
  const bottom = top + height;
  const tail = `M${right - 130} ${bottom} L${right + 60} ${bottom + 70} L${right - 70} ${bottom} Z`;

  return { cx, cy, radius, bubble: { left, top, width, height }, tail };
}

/** Draws one scene framing device, or nothing for "none". */
export function SceneFraming(props: { theme: KitTheme; scene: ResolvedScene; localFrame: number }) {
  const { theme, scene, localFrame } = props;
  const kind = scene.framing ?? "none";
  if (kind === "none") return null;
  const character = scene.components.find((component) => component.type === "Character");
  const geometry = framingGeometry(kind, character?.box);
  const seed = `framing:${scene.id}`;

  if (kind === "circle") {
    const wobble = organicAmp(seed, localFrame, 3, 0.012, 0);
    const radius = geometry.radius + wobble;
    return (
      <svg data-layer="framing" data-framing="circle" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={geometry.cx} cy={geometry.cy} r={radius} fill={mix(color(theme, "paper"), color(theme, "highlight"), 0.5)} />
        <circle cx={geometry.cx} cy={geometry.cy} r={radius} fill="none" stroke={color(theme, "accent")} strokeWidth={10} />
        <circle cx={geometry.cx} cy={geometry.cy} r={Math.max(0, radius - 26)} fill="none" stroke={color(theme, "white")} strokeWidth={4} opacity={0.7} />
      </svg>
    );
  }

  const wobble = organicAmp(seed, localFrame, 4, 0.01, 1);
  const { left, top, width, height } = geometry.bubble;
  return (
    <svg data-layer="framing" data-framing="bubble" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0 }}>
      <g transform={`translate(${wobble.toFixed(2)} 0)`}>
        <path d={geometry.tail} fill={color(theme, "card")} stroke={color(theme, "ink")} strokeWidth={8} strokeLinejoin="round" />
        <rect
          x={left}
          y={top}
          width={width}
          height={height}
          rx={44}
          fill={color(theme, "card")}
          stroke={color(theme, "ink")}
          strokeWidth={8}
        />
      </g>
    </svg>
  );
}
