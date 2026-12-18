import { expect, it } from "vitest";
import { mediaLayerStyle } from "./mediaLayerMotion.js";
import type { EpisodeMediaLayer } from "./episode.js";

it("moves a transparent layer independently over the beat", () => {
  const layer: EpisodeMediaLayer = { kind: "image", file: "media/person.png", source: "Creator", license: "Owned", opacity: 0.9, startTransform: { x: 0, y: 0, scale: 1 }, endTransform: { x: 0.04, y: -0.02, scale: 1.1 } };
  const first = mediaLayerStyle(layer, 0, 100);
  const last = mediaLayerStyle(layer, 99, 100);
  expect(first.opacity).toBe(0.9);
  expect(first.transform).toBe("translate(0%, 0%) scale(1)");
  expect(last.transform).toBe("translate(4%, -2%) scale(1.1)");
});
