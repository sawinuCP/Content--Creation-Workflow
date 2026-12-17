import { interpolate, spring } from "remotion";
import { seededRandom } from "./motion.js";

/** Bouncy entrance (overshoots ~8%). Use for things that should "pop"; the default enterMotion is critically damped. */
export function popSpring(frame: number, fps: number, delayFrames = 0): number {
  return spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 11, mass: 0.7, stiffness: 150 },
    durationInFrames: Math.max(1, Math.round(fps * 0.7)),
  });
}

/** 0..1 linear progress of a timed action starting at `delaySec`. Always finite. */
export function actionProgress(frame: number, fps: number, delaySec: number, durationSec: number): number {
  if (!Number.isFinite(frame)) return 1;
  const start = delaySec * fps;
  const length = Math.max(1, durationSec * fps);
  return Math.min(1, Math.max(0, (frame - start) / length));
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export interface Countable {
  prefix: string;
  value: number;
  decimals: number;
  suffix: string;
  grouped: boolean;
}

/** Splits "$4.1 million", "-10%", "≈21K", "1,250" into a prefix, a number and a suffix. Returns null if there is no number. */
export function parseCountable(text: string): Countable | null {
  const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s.exec(text);
  if (!match) return null;
  const raw = match[2];
  const value = Number.parseFloat(raw.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  return { prefix: match[1], value, decimals, suffix: match[3], grouped: raw.includes(",") };
}

export function formatCounted(parsed: Countable, current: number): string {
  const fixed = current.toFixed(parsed.decimals);
  const body = parsed.grouped ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: parsed.decimals, maximumFractionDigits: parsed.decimals }) : fixed;
  return `${parsed.prefix}${body}${parsed.suffix}`;
}

/** The text to show `frame` frames in: the number eases from 0 to its final value, everything else stays put. */
export function countUpText(text: string, frame: number, fps: number, delaySec = 0.15, durationSec = 0.9): string {
  const parsed = parseCountable(text);
  if (!parsed) return text;
  const t = easeOutCubic(actionProgress(frame, fps, delaySec, durationSec));
  return formatCounted(parsed, parsed.value * t);
}

/** Numeric count-up for gauges and percentages. */
export function countUpNumber(target: number, frame: number, fps: number, delaySec = 0.15, durationSec = 0.9): number {
  return target * easeOutCubic(actionProgress(frame, fps, delaySec, durationSec));
}

export interface ShakeOffset {
  x: number;
  y: number;
  rotate: number;
}

/** Decaying camera shake, deterministic. Zero before `startFrame` and after `durationFrames`. */
export function shakeOffset(frame: number, startFrame: number, durationFrames: number, intensityPx: number, seed: number): ShakeOffset {
  const local = frame - startFrame;
  if (!Number.isFinite(local) || local < 0 || local >= durationFrames) return { x: 0, y: 0, rotate: 0 };
  const decay = (1 - local / durationFrames) ** 2;
  const r = seededRandom(seed + local * 7919);
  return {
    x: (r() * 2 - 1) * intensityPx * decay,
    y: (r() * 2 - 1) * intensityPx * decay,
    rotate: (r() * 2 - 1) * intensityPx * 0.04 * decay,
  };
}
export const SHAKE_FRAMES = 14;
export const CONFETTI_FRAMES = 60;
export const POP_FRAMES = 12;

export interface ConfettiPiece {
  x0: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  colorIndex: number;
  round: boolean;
}

/** Fixed pieces for a seed; the same seed always gives the same burst. */
export function confettiPieces(seed: number, count = 46): ConfettiPiece[] {
  const r = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    x0: 540 + (r() * 2 - 1) * 90,
    vx: (r() * 2 - 1) * 14,
    vy: -(10 + r() * 16),
    rot: r() * 360,
    vrot: (r() * 2 - 1) * 18,
    size: 14 + r() * 18,
    colorIndex: Math.floor(r() * 4),
    round: r() < 0.3,
  }));
}

export interface ConfettiPose {
  x: number;
  y: number;
  rot: number;
  opacity: number;
}

/** Burst from the lower middle that falls with gravity and fades out. `t` is frames since the burst started. */
export function confettiPose(piece: ConfettiPiece, t: number, originY = 1050): ConfettiPose {
  const gravity = 0.55;
  const drag = 0.985;
  const tt = Math.max(0, t);
  const x = piece.x0 + piece.vx * ((1 - drag ** tt) / (1 - drag));
  const y = originY + piece.vy * tt + 0.5 * gravity * tt * tt;
  return { x, y, rot: piece.rot + piece.vrot * tt, opacity: interpolate(tt, [CONFETTI_FRAMES * 0.6, CONFETTI_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) };
}

/** Scale multiplier for an emphasis pop at `atFrame`: 1 -> ~1.07 -> 1. */
export function popPulse(frame: number, atFrame: number): number {
  const local = frame - atFrame;
  if (!Number.isFinite(local) || local < 0 || local >= POP_FRAMES) return 1;
  return 1 + 0.07 * Math.sin((local / POP_FRAMES) * Math.PI);
}

export interface ArrowGeometry {
  /** Quadratic curve from `from` to the arrow tip, in the same units as the inputs. */
  curve: string;
  /** Two short strokes forming the arrow head at `to`. */
  head: string;
}

/** A gently curved arrow. Coordinates are in whatever box the caller uses (e.g. 0..400). */
export function arrowGeometry(from: [number, number], to: [number, number], bend = 0.18, headSize = 26): ArrowGeometry {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const angle = Math.atan2(y2 - cy, x2 - cx);
  const a1 = angle + Math.PI * 0.85;
  const a2 = angle - Math.PI * 0.85;
  const p1 = [x2 + Math.cos(a1) * headSize, y2 + Math.sin(a1) * headSize];
  const p2 = [x2 + Math.cos(a2) * headSize, y2 + Math.sin(a2) * headSize];
  const f = (n: number) => Math.round(n * 10) / 10;
  return {
    curve: `M ${f(x1)} ${f(y1)} Q ${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`,
    head: `M ${f(p1[0])} ${f(p1[1])} L ${f(x2)} ${f(y2)} L ${f(p2[0])} ${f(p2[1])}`,
  };
}

export const PUNCH_IN_FRAMES = 5;
export const PUNCH_HOLD_FRAMES = 18;
export const PUNCH_OUT_FRAMES = 10;
export const PUNCH_FRAMES = PUNCH_IN_FRAMES + PUNCH_HOLD_FRAMES + PUNCH_OUT_FRAMES;

/** Editor-style punch-in: the whole frame snaps in to ~1.09x, holds briefly, then eases back. Returns 1 outside its window. */
export function punchScale(frame: number, atFrame: number, strength = 0.09): number {
  const t = frame - atFrame;
  if (!Number.isFinite(t) || t < 0 || t >= PUNCH_FRAMES) return 1;
  if (t < PUNCH_IN_FRAMES) return 1 + strength * (1 - (1 - t / PUNCH_IN_FRAMES) ** 3);
  if (t < PUNCH_IN_FRAMES + PUNCH_HOLD_FRAMES) return 1 + strength;
  const back = (t - PUNCH_IN_FRAMES - PUNCH_HOLD_FRAMES) / PUNCH_OUT_FRAMES;
  return 1 + strength * (1 - back * back * (3 - 2 * back));
}
