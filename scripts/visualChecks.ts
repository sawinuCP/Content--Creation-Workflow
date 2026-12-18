import type { EpisodeBox } from "../packages/composition-templates/src/kit/episodeLayout.js";
import { CAPTION_BAND, CAPTION_CLEARANCE, CANVAS_WIDTH } from "../packages/composition-templates/src/kit/episodeLayout.js";
import type { KitSafeZones } from "../packages/composition-templates/src/kit/theme.js";

export interface Rgb { r: number; g: number; b: number }

/** Artwork may fill the canvas; only foreground components must respect safe areas. */
export function contentInsideSafeZone(boxes: EpisodeBox[], zones: KitSafeZones): boolean {
  return boxes.every((box) =>
    box.left >= zones.leftPx && box.right <= CANVAS_WIDTH - zones.rightPx &&
    box.top >= zones.topPx && box.bottom <= CAPTION_BAND.top - CAPTION_CLEARANCE,
  );
}

/** Detect the solid accent-colour debug badge in the top-left, allowing the muted fixture watermark. */
export function hasDebugBadge(frame: Rgb[], width: number, height: number, accent: Rgb): boolean {
  const maxX = Math.round(width * 0.25);
  const maxY = Math.round(height * 0.04);
  let matching = 0;
  for (let y = 0; y < maxY; y += 1) {
    for (let x = 0; x < maxX; x += 1) {
      const pixel = frame[y * width + x];
      if (Math.hypot(pixel.r - accent.r, pixel.g - accent.g, pixel.b - accent.b) < 55) matching += 1;
    }
  }
  return matching / (maxX * maxY) > 0.08;
}
