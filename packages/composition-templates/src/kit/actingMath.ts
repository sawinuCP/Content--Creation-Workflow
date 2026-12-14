/** Pure acting maths (no React). All angles in degrees, positions in canvas px. */

export const SAFE_LEFT = 60;
export const SAFE_RIGHT = 950;
export const IDLE_START_FRAME = 6;
export const WALK_FRAMES = 18;
export const LEG_SWING_DEG = 12;
export const LEG_SWAP_FRAMES = 6;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/**
 * Idle weight shift: torso +-1.5 deg and figure +-3 px on a 4.5 s sine. It is
 * exactly 0 during the first 6 frames of a pose and fades in over 12 frames,
 * so a one-shot pose is never fighting the idle sway.
 */
export function idleWeight(poseFrame: number, fps: number): { torsoDeg: number; shiftPx: number } {
  const amount = clamp01((poseFrame - IDLE_START_FRAME) / 12);
  const wave = Math.sin(((poseFrame / fps) * Math.PI * 2) / 4.5);
  return { torsoDeg: 1.5 * wave * amount, shiftPx: 3 * wave * amount };
}

/**
 * Walk-in from the safe edge. Returns the horizontal offset of the figure
 * relative to its final place and the two leg angles. The figure never
 * leaves [SAFE_LEFT, SAFE_RIGHT]: it starts at the safe edge, not off-screen.
 */
export function walkIn(
  enter: "left" | "right" | undefined,
  frame: number,
  figure: { centerX: number; halfWidth: number },
): { offsetX: number; leftLegDeg: number; rightLegDeg: number } {
  if (!enter || frame >= WALK_FRAMES) return { offsetX: 0, leftLegDeg: 0, rightLegDeg: 0 };
  const startCenter = enter === "left" ? SAFE_LEFT + figure.halfWidth : SAFE_RIGHT - figure.halfWidth;
  const distance = startCenter - figure.centerX;
  const progress = easeOutCubic(frame / WALK_FRAMES);
  const sign = Math.floor(frame / LEG_SWAP_FRAMES) % 2 === 0 ? 1 : -1;
  const taper = 1 - progress * 0.5;
  return {
    offsetX: distance * (1 - progress),
    leftLegDeg: LEG_SWING_DEG * sign * taper,
    rightLegDeg: -LEG_SWING_DEG * sign * taper,
  };
}
