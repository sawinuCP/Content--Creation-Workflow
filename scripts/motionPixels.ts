/**
 * Pixel-level check of a rendered video: does something actually change on screen?
 * Works on small grayscale frames sampled at a low rate. The caption band and the
 * watermark strip are ignored, so caption word highlights never count as motion.
 */

export interface ActivityOptions {
  width: number;
  height: number;
  sampleFps: number;
  /** Frames apart that are compared (default 2 => 0.33 s at 6 fps). */
  lag?: number;
  /** Gray-level difference that counts as a changed pixel. */
  pixelDelta?: number;
  /** Fraction of the checked area that must change for a sample to be "active". 3% sits above idle drift and breathing (about 1-2%) and below entrances (5-20%). */
  activeFraction?: number;
  /** Rows (fractions of height) that are ignored: [top, bottom] pairs. */
  ignoreBands?: Array<[number, number]>;
}

export interface ActivityResult {
  /** Fraction of changed pixels per sample (index = sample frame). */
  changed: number[];
  active: boolean[];
  /** Longest run without activity, in seconds, and where it starts. */
  longestStillSec: number;
  longestStillStartSec: number;
  stillRuns: Array<{ startSec: number; seconds: number }>;
}

export const DEFAULT_IGNORE_BANDS: Array<[number, number]> = [
  [0, 0.08], // watermark strip
  [0.52, 0.78], // caption band
];

export function analyzeActivity(frames: Uint8Array[], options: ActivityOptions): ActivityResult {
  const { width, height, sampleFps } = options;
  const lag = options.lag ?? 2;
  const pixelDelta = options.pixelDelta ?? 20;
  const activeFraction = options.activeFraction ?? 0.03;
  const bands = options.ignoreBands ?? DEFAULT_IGNORE_BANDS;
  const rowCounted = Array.from({ length: height }, (_, y) => !bands.some(([a, b]) => y >= a * height && y < b * height));
  const counted = rowCounted.filter(Boolean).length * width;
  const changed: number[] = [];
  for (let i = 0; i < frames.length; i += 1) {
    if (i < lag) {
      changed.push(0);
      continue;
    }
    const a = frames[i];
    const b = frames[i - lag];
    let n = 0;
    for (let y = 0; y < height; y += 1) {
      if (!rowCounted[y]) continue;
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        if (Math.abs(a[row + x] - b[row + x]) > pixelDelta) n += 1;
      }
    }
    changed.push(counted === 0 ? 0 : n / counted);
  }
  // A sample is active if it, or a neighbour within the lag window, shows change: a change at t shows up in i..i+lag-1.
  const active = changed.map((value) => value >= activeFraction);
  // The first `lag` samples have nothing to compare with; the opening frame counts as a change from black/nothing.
  for (let i = 0; i < Math.min(lag, active.length); i += 1) active[i] = true;
  const stillRuns: Array<{ startSec: number; seconds: number }> = [];
  let runStart = -1;
  for (let i = 0; i <= active.length; i += 1) {
    const isStill = i < active.length && !active[i];
    if (isStill && runStart < 0) runStart = i;
    if (!isStill && runStart >= 0) {
      stillRuns.push({ startSec: runStart / sampleFps, seconds: (i - runStart) / sampleFps });
      runStart = -1;
    }
  }
  const longest = stillRuns.reduce((best, run) => (run.seconds > best.seconds ? run : best), { startSec: 0, seconds: 0 });
  return { changed, active, longestStillSec: longest.seconds, longestStillStartSec: longest.startSec, stillRuns };
}
