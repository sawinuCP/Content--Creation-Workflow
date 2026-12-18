import { describe, expect, it } from "vitest";
import {
  CONFETTI_FRAMES,
  SHAKE_FRAMES,
  arrowGeometry,
  confettiPieces,
  confettiPose,
  countUpNumber,
  countUpText,
  parseCountable,
  PUNCH_FRAMES,
  popPulse,
  punchScale,
  shakeOffset,
} from "./effects";

describe("count-up", () => {
  it("parses prefix, number and suffix", () => {
    expect(parseCountable("$4.1 million")).toMatchObject({ prefix: "$", value: 4.1, decimals: 1, suffix: " million" });
    expect(parseCountable("-10%")).toMatchObject({ prefix: "-", value: 10, suffix: "%" });
    expect(parseCountable("1,250")).toMatchObject({ value: 1250, grouped: true });
    expect(parseCountable("no digits")).toBeNull();
  });
  it("starts at zero, ends at the exact original text", () => {
    expect(countUpText("-10%", 0, 30)).toBe("-0%");
    expect(countUpText("$4.1 million", 200, 30)).toBe("$4.1 million");
    expect(countUpText("1,250", 200, 30)).toBe("1,250");
    expect(countUpText("≈21K", 200, 30)).toBe("≈21K");
  });
  it("is monotonic and leaves text without numbers alone", () => {
    let last = -1;
    for (let f = 0; f < 40; f += 1) {
      const v = countUpNumber(80, f, 30);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    expect(last).toBe(80);
    expect(countUpText("TBD", 3, 30)).toBe("TBD");
    expect(countUpNumber(50, Number.NaN, 30)).toBe(50);
  });
});

describe("shake", () => {
  it("is zero outside its window and decays inside it", () => {
    expect(shakeOffset(5, 10, SHAKE_FRAMES, 20, 1)).toEqual({ x: 0, y: 0, rotate: 0 });
    expect(shakeOffset(10 + SHAKE_FRAMES, 10, SHAKE_FRAMES, 20, 1)).toEqual({ x: 0, y: 0, rotate: 0 });
    const early = shakeOffset(11, 10, SHAKE_FRAMES, 20, 1);
    expect(Math.abs(early.x) + Math.abs(early.y)).toBeGreaterThan(0);
    const maxLate = Math.max(...[11, 12].map((f) => Math.abs(shakeOffset(f, 10, SHAKE_FRAMES, 20, 1).x)));
    expect(maxLate).toBeLessThanOrEqual(20);
  });
  it("is deterministic", () => {
    expect(shakeOffset(12, 10, SHAKE_FRAMES, 20, 7)).toEqual(shakeOffset(12, 10, SHAKE_FRAMES, 20, 7));
  });
});

describe("confetti and pop", () => {
  it("same seed gives the same pieces; poses are finite and fade out", () => {
    const a = confettiPieces(42);
    expect(a).toEqual(confettiPieces(42));
    expect(a).not.toEqual(confettiPieces(43));
    for (const piece of a) {
      for (const t of [0, 10, 30, CONFETTI_FRAMES]) {
        const pose = confettiPose(piece, t);
        expect(Number.isFinite(pose.x) && Number.isFinite(pose.y) && Number.isFinite(pose.rot)).toBe(true);
      }
      expect(confettiPose(piece, CONFETTI_FRAMES).opacity).toBe(0);
      expect(confettiPose(piece, 0).opacity).toBe(1);
    }
  });
  it("pop pulse returns to exactly 1", () => {
    expect(popPulse(0, 10)).toBe(1);
    expect(popPulse(16, 10)).toBeGreaterThan(1);
    expect(popPulse(100, 10)).toBe(1);
  });
});

describe("arrow", () => {
  it("builds finite path strings", () => {
    const g = arrowGeometry([10, 10], [300, 200]);
    expect(g.curve).toMatch(/^M [\d.-]+ [\d.-]+ Q /);
    expect(g.head).not.toMatch(/NaN/);
    expect(arrowGeometry([5, 5], [5, 5]).head).not.toMatch(/NaN/);
  });
});

describe("punch-in", () => {
  it("starts and ends at exactly 1, peaks near 1.06, never goes below 1", () => {
    expect(punchScale(9, 10)).toBe(1);
    expect(punchScale(10 + PUNCH_FRAMES, 10)).toBe(1);
    let peak = 1;
    for (let f = 10; f < 10 + PUNCH_FRAMES; f += 1) {
      const v = punchScale(f, 10);
      expect(v).toBeGreaterThanOrEqual(1);
      peak = Math.max(peak, v);
    }
    expect(peak).toBeCloseTo(1.06, 2);
  });
});
