import { describe, expect, it } from "vitest";
import { contentInsideSafeZone, hasDebugBadge, type Rgb } from "./visualChecks.js";

const zones = { topPx: 290, bottomPx: 420, leftPx: 60, rightPx: 130 };

describe("frame-safe foreground", () => {
  it("allows a full-bleed background while keeping foreground inside the content area", () => {
    expect(contentInsideSafeZone([{ left: 60, right: 950, top: 310, bottom: 1100 }], zones)).toBe(true);
    expect(contentInsideSafeZone([{ left: 30, right: 950, top: 310, bottom: 1100 }], zones)).toBe(false);
    expect(contentInsideSafeZone([{ left: 60, right: 950, top: 310, bottom: 1190 }], zones)).toBe(false);
  });
});

describe("debug badge detection", () => {
  const width = 100;
  const height = 100;
  const accent = { r: 169, g: 50, b: 27 };
  const frame = () => Array.from({ length: width * height }, (): Rgb => ({ r: 240, g: 220, b: 180 }));

  it("does not mistake a cinematic background or muted watermark for a debug label", () => {
    const pixels = frame();
    for (let x = 6; x < 24; x += 1) pixels[3 * width + x] = { r: 59, g: 85, b: 109 };
    expect(hasDebugBadge(pixels, width, height, accent)).toBe(false);
  });

  it("detects an accent-filled badge in the top-left corner", () => {
    const pixels = frame();
    for (let y = 1; y < 4; y += 1) for (let x = 3; x < 20; x += 1) pixels[y * width + x] = accent;
    expect(hasDebugBadge(pixels, width, height, accent)).toBe(true);
  });

  it("full-screen layouts may use the whole height but keep the side margin", () => {
    expect(contentInsideSafeZone([{ left: 100, right: 980, top: 160, bottom: 1700 }], zones, true)).toBe(true);
    expect(contentInsideSafeZone([{ left: 60, right: 980, top: 160, bottom: 1700 }], zones, true)).toBe(false);
    expect(contentInsideSafeZone([{ left: 100, right: 980, top: 160, bottom: 1700 }], zones, false)).toBe(false);
  });
});
