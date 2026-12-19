import { describe, expect, it } from "vitest";
import { mediaFramingStyle, mediaWashGradient } from "./mediaFraming.js";
import type { EpisodeMedia } from "./episode.js";

const media: EpisodeMedia = {
  kind: "image", file: "media/desk.jpg", source: "Creator", license: "Owned",
  focalPoint: { x: 0.7, y: 0.4 },
  startCrop: { x: 0, y: 0, scale: 1 },
  endCrop: { x: -0.03, y: 0.02, scale: 1.15 },
};

describe("media framing", () => {
  it("moves from the declared crop start to end around the focal point", () => {
    const first = mediaFramingStyle(media, 0, 100);
    const middle = mediaFramingStyle(media, 50, 100);
    const last = mediaFramingStyle(media, 99, 100);
    expect(first.objectPosition).toBe("70% 40%");
    expect(first.transform).toBe("translate(0%, 0%) scale(1)");
    expect(last.transform).toBe("translate(-3%, 2%) scale(1.15)");
    expect(middle.transform).not.toBe(first.transform);
    expect(middle.transform).not.toBe(last.transform);
  });
  it("makes the default paper scrim adjustable for reviewed stock footage", () => {
    expect(mediaWashGradient("#F5F1E8", 0.5)).toContain("#F5F1E880 0%");
    expect(mediaWashGradient("#F5F1E8", 0.5)).toContain("#F5F1E840 40%");
  });
  it("softens only scene media and applies a bounded tone without changing text layers", () => {
    const styled = mediaFramingStyle({ ...media, blurPx: 7, gradePreset: "warm" }, 50, 100);
    expect(styled.filter).toContain("blur(7px)");
    expect(styled.filter).toContain("sepia(0.06)");
    expect(styled.transform).toContain("scale(1.09");
  });
});
