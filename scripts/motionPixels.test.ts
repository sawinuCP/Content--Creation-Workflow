import { describe, expect, it } from "vitest";
import { analyzeActivity } from "./motionPixels";

const W = 20;
const H = 40;
const frame = (fill: number, box?: { y0: number; y1: number; value: number }) => {
  const f = new Uint8Array(W * H).fill(fill);
  if (box) for (let y = box.y0; y < box.y1; y += 1) for (let x = 0; x < W; x += 1) f[y * W + x] = box.value;
  return f;
};

describe("analyzeActivity", () => {
  it("flags a frozen video as one long still run", () => {
    const frames = Array.from({ length: 60 }, () => frame(100));
    const r = analyzeActivity(frames, { width: W, height: H, sampleFps: 6 });
    expect(r.longestStillSec).toBeGreaterThan(8);
  });
  it("sees a block appearing in the content area", () => {
    const frames = Array.from({ length: 60 }, (_, i) => frame(100, i >= 30 ? { y0: 10, y1: 20, value: 220 } : undefined));
    const r = analyzeActivity(frames, { width: W, height: H, sampleFps: 6 });
    expect(r.active[30] || r.active[31]).toBe(true);
    expect(r.longestStillSec).toBeGreaterThan(4);
  });
  it("ignores changes inside the caption band and watermark strip", () => {
    const frames = Array.from({ length: 60 }, (_, i) => frame(100, i % 2 ? { y0: 22, y1: 30, value: 250 } : { y0: 0, y1: 2, value: 250 }));
    const r = analyzeActivity(frames, { width: W, height: H, sampleFps: 6 });
    expect(r.longestStillSec).toBeGreaterThan(8);
  });
  it("tiny drift is not meaningful change", () => {
    const frames = Array.from({ length: 60 }, (_, i) => frame(100 + (i % 2)));
    const r = analyzeActivity(frames, { width: W, height: H, sampleFps: 6 });
    expect(r.longestStillSec).toBeGreaterThan(8);
  });
});
