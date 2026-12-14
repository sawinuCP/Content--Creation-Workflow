import { describe, expect, it } from "vitest";
import { armForward, solveArm, UPPER_ARM_LEN, LOWER_ARM_LEN } from "./rig";
import { SAFE_LEFT, SAFE_RIGHT, WALK_FRAMES, idleWeight, walkIn } from "./actingMath";

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("solveArm (two-bone IK)", () => {
  const shoulders: [number, number][] = [[72, 112], [128, 112]];
  it("puts the hand within 0.5 px of every reachable target, both shoulders, both elbow choices", () => {
    for (const shoulder of shoulders) {
      for (let angle = 0; angle < 360; angle += 20) {
        for (const radius of [20, 45, 70, 88]) {
          const a = (angle * Math.PI) / 180;
          const target: [number, number] = [shoulder[0] + Math.cos(a) * radius, shoulder[1] + Math.sin(a) * radius];
          for (const down of [true, false]) {
            const r = solveArm(shoulder, target, UPPER_ARM_LEN, LOWER_ARM_LEN, down);
            expect(r.reachable).toBe(true);
            const fk = armForward(shoulder, r.upperDeg, r.lowerDeg).hand;
            expect(dist(fk, target), `angle ${angle} radius ${radius}`).toBeLessThan(0.5);
          }
        }
      }
    }
  });
  it("straight arm at maximum reach (lower angle ~0)", () => {
    const r = solveArm([72, 112], [72 - 90, 112], UPPER_ARM_LEN, LOWER_ARM_LEN);
    expect(Math.abs(r.lowerDeg)).toBeLessThan(0.5);
  });
  it("sharply bent elbow for a close target", () => {
    const r = solveArm([72, 112], [72, 112 + 20]);
    expect(Math.abs(r.lowerDeg)).toBeGreaterThan(90);
  });
  it("clamps an unreachable target to max reach in the same direction", () => {
    const r = solveArm([72, 112], [72 + 500, 112]);
    expect(r.reachable).toBe(false);
    expect(dist(r.hand, [72 + 90, 112])).toBeLessThan(0.5);
  });
  it("elbowDown puts the elbow lower than elbowUp", () => {
    const target: [number, number] = [72 - 50, 112 + 20];
    const e = (down: boolean) => {
      const r = solveArm([72, 112], target, UPPER_ARM_LEN, LOWER_ARM_LEN, down);
      return armForward([72, 112], r.upperDeg, r.lowerDeg).elbow[1];
    };
    expect(e(true)).toBeGreaterThan(e(false));
  });
});

describe("acting maths", () => {
  it("idle is exactly 0 for the first 6 frames of a pose and bounded afterwards", () => {
    for (let f = 0; f <= 6; f++) expect(idleWeight(f, 30)).toEqual({ torsoDeg: 0, shiftPx: 0 });
    let maxTorso = 0;
    let maxShift = 0;
    for (let f = 0; f < 400; f++) {
      const w = idleWeight(f, 30);
      maxTorso = Math.max(maxTorso, Math.abs(w.torsoDeg));
      maxShift = Math.max(maxShift, Math.abs(w.shiftPx));
    }
    expect(maxTorso).toBeLessThanOrEqual(1.5);
    expect(maxShift).toBeLessThanOrEqual(3);
    expect(maxShift).toBeGreaterThan(2);
  });
  it("walk-in never leaves the safe rect over frames 0..30 (both sides)", () => {
    for (const enter of ["left", "right"] as const) {
      for (const centerX of [300, 540, 800]) {
        for (let f = 0; f <= 30; f++) {
          const w = walkIn(enter, f, { centerX, halfWidth: 100 });
          const x = centerX + w.offsetX;
          expect(x - 100, `${enter} ${centerX} f${f}`).toBeGreaterThanOrEqual(SAFE_LEFT - 1e-6);
          expect(x + 100).toBeLessThanOrEqual(SAFE_RIGHT + 1e-6);
        }
      }
    }
  });
  it("legs alternate while walking and are still afterwards; offset ends at 0", () => {
    const a = walkIn("left", 2, { centerX: 540, halfWidth: 100 });
    const b = walkIn("left", 8, { centerX: 540, halfWidth: 100 });
    expect(Math.sign(a.leftLegDeg)).toBe(-Math.sign(b.leftLegDeg));
    expect(a.rightLegDeg).toBeCloseTo(-a.leftLegDeg, 6);
    const done = walkIn("left", WALK_FRAMES, { centerX: 540, halfWidth: 100 });
    expect(done).toEqual({ offsetX: 0, leftLegDeg: 0, rightLegDeg: 0 });
    expect(walkIn("left", 0, { centerX: 540, halfWidth: 100 }).offsetX).toBeLessThan(0);
  });
});
