import { describe, expect, it } from "vitest";
import { mediaFramingStyle } from "./mediaFraming.js";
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
});
