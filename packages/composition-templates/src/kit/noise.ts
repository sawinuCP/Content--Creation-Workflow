/**
 * Organic motion helpers built on @remotion/noise.
 *
 * Everything here is a pure function of (seed, frame, channel), so a frame
 * renders identically every time and the renderer never needs Math.random.
 * Values are smooth in `frame` (unlike a per-frame hash), which is what makes
 * idle sway and background drift read as "alive" instead of jittery.
 */

import { noise2D } from "@remotion/noise";

/** Signed organic value in roughly [-1, 1], smooth across frames. */
export function organic(seed: string | number, frame: number, rate = 0.01, channel = 0): number {
  const value = noise2D(seed, frame * rate, channel);
  return Number.isFinite(value) ? value : 0;
}

/** Organic value scaled to a pixel/degree amplitude, e.g. bob(seed, f, 6). */
export function organicAmp(seed: string | number, frame: number, amplitude: number, rate = 0.01, channel = 0): number {
  return organic(seed, frame, rate, channel) * amplitude;
}
