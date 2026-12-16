import { interpolate, spring } from "remotion";
import { makeRect } from "@remotion/shapes";
import type { EpisodeBox } from "./episodeLayout.js";

/** Deterministic 32-bit string hash (FNV-1a). */
export function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — the same seed always gives the same stream. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EnterMotion {
  progress: number;
  opacity: number;
  translateY: number;
  scale: number;
}

/**
 * Entrance motion: a seeded 0-3 frame stagger, then a spring. No Math.random,
 * so a frame renders identically every time.
 */
export function enterMotion(frame: number, fps: number, seed: number): EnterMotion {
  const random = seededRandom(seed);
  const delay = Math.floor(random() * 4);
  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, mass: 0.6, stiffness: 120 },
    durationInFrames: Math.max(1, Math.round(fps * 0.6)),
  });
  return {
    progress,
    opacity: progress,
    translateY: interpolate(progress, [0, 1], [28, 0]),
    scale: interpolate(progress, [0, 1], [0.94, 1]),
  };
}

/** Gentle push-in used on the character layer. */
export function pushIn(frame: number, durationFrames: number, amount = 0.035): number {
  return interpolate(frame, [0, Math.max(1, durationFrames)], [1, 1 + amount], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

/** Bar grow-in for charts. */
export function barGrow(frame: number, fps: number, index: number): number {
  const start = Math.round(fps * (0.08 + index * 0.06));
  return spring({
    frame: Math.max(0, frame - start),
    fps,
    config: { damping: 200, mass: 0.5 },
    durationInFrames: Math.max(1, Math.round(fps * 0.5)),
  });
}

export const TRANSITION_FRAMES: Record<string, number> = { cut: 0, slide: 10, zoom: 9, iris: 14, silhouette: 8 };

export interface TransitionStyle {
  opacity: number;
  translateX: number;
  scale: number;
  /** Circle radius in px around the canvas centre, or null for no clipping. */
  clipRadius: number | null;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** How the incoming scene is drawn `localFrame` frames after it starts. The result is finite for any input. */
export function transitionStyle(kind: string, localFrame: number): TransitionStyle {
  const dur = TRANSITION_FRAMES[kind] ?? 0;
  const none: TransitionStyle = { opacity: 1, translateX: 0, scale: 1, clipRadius: null };
  if (dur === 0 || !Number.isFinite(localFrame) || localFrame >= dur) return none;
  const p = easeOutCubic(Math.max(0, localFrame) / dur);
  if (kind === "slide") return { ...none, translateX: Math.round((1 - p) * 1080) };
  if (kind === "zoom") return { ...none, opacity: p, scale: 1.15 - 0.15 * p };
  if (kind === "iris") return { ...none, clipRadius: Math.round(p * 1800) };
  return none;
}

/** Height band the silhouette wipe covers. It stops above the caption band so captions stay legible. */
export const SILHOUETTE_TOP = 120;
export const SILHOUETTE_BOTTOM = 1180;
/** Width of the trailing ink silhouette bar, px. */
export const SILHOUETTE_BAND = 120;

export interface SilhouetteWipe {
  /** Fraction of the canvas width already revealed, 0.08..1 (never 0, so the bar starts inside the frame). */
  reveal: number;
  /** Canvas x of the leading (paper) edge, px. */
  edgePx: number;
  /** Width of the trailing ink bar, px. */
  bandWidth: number;
}

/**
 * Hard white/black silhouette wipe used by the `silhouette` transition. The
 * incoming scene is revealed left-to-right; a paper edge line leads and an ink
 * bar trails it. It starts 8% in so the bar never sits on the top/left margin
 * band checked by the frame QC, and it stays above the caption band.
 */
export function silhouetteWipe(localFrame: number): SilhouetteWipe {
  const dur = TRANSITION_FRAMES.silhouette;
  const t = Number.isFinite(localFrame) ? Math.min(1, Math.max(0, localFrame / dur)) : 1;
  const reveal = 0.08 + 0.92 * easeOutCubic(t);
  return { reveal, edgePx: Math.round(reveal * 1080), bandWidth: SILHOUETTE_BAND };
}

/** Build an SVG clip-path string from a character box, using a rounded rect from @remotion/shapes. */
export function characterSilhouetteClip(box?: EpisodeBox): string | null {
  if (!box) return null;
  const { left, right, top, bottom } = box;
  // Create a rounded-rect SVG path using the same geometry as makeRect,
  // but positioned at the character's box. The path format is:
  // M x,y ... Z  (absolute SVG moveto/lineto)
  const width = right - left;
  const height = bottom - top;
  const r = Math.min(0.15 * width, 0.15 * height, 30); // clamp radius
  // Start at top-left, go around with rounded corners
  const x = left;
  const y = top;
  const path = `M ${x + r} ${y} L ${x + width - r} ${y} A ${r} ${r} 0 0 1 ${x + width} ${y + r} L ${x + width} ${y + height - r} A ${r} ${r} 0 0 1 ${x + width - r} ${y + height} L ${x + r} ${y + height} A ${r} ${r} 0 0 1 ${x} ${y + height - r} Z`;
  return path;
}

