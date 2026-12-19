import { describe, expect, it } from "vitest";
import paperOffice from "../../../../config/themes/paper-office.json";
import { episodeLayoutGuard, type EpisodeLayoutBox } from "../../../layout-engine/src/layoutEngine.js";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CAPTION_BAND,
  EPISODE_LAYOUT_IDS,
  captionBox,
  episodeSlotBoxes,
  faceRegion,
  isFullLayout,
} from "./episodeLayout.js";
import { DECLARED_OVERLAPS, slotBoxes } from "./slots.js";
import type { KitTheme } from "./theme.js";

const theme = paperOffice as KitTheme;
const safe = {
  left: theme.safeZones.leftPx,
  right: CANVAS_WIDTH - theme.safeZones.rightPx,
  top: theme.safeZones.topPx,
  bottom: CANVAS_HEIGHT - theme.safeZones.bottomPx,
};

function episodeBoxes(layout: (typeof EPISODE_LAYOUT_IDS)[number]): EpisodeLayoutBox[] {
  return [
    ...episodeSlotBoxes(layout, theme.safeZones).map((box) => ({
      id: box.id,
      box,
      face: box.id === "character",
      faceBox: box.id === "character" ? faceRegion(box) : undefined,
    })),
    { id: "caption", box: captionBox(), caption: true },
  ];
}

describe("episode layout rules", () => {
  it("keeps captions in the 62-78% canvas band", () => {
    const caption = captionBox();
    expect(caption.top).toBe(Math.round(CANVAS_HEIGHT * 0.62));
    expect(caption.bottom).toBe(Math.round(CANVAS_HEIGHT * 0.78));
    expect(CAPTION_BAND.top).toBe(caption.top);
    expect(CAPTION_BAND.bottom).toBe(caption.bottom);
  });

  it("passes every episode layout with no findings", () => {
    for (const layout of EPISODE_LAYOUT_IDS.filter((id) => !isFullLayout(id))) {
      const result = episodeLayoutGuard(() => episodeBoxes(layout), [0, 30, 90], {
        safe,
        canvasHeight: CANVAS_HEIGHT,
      });
      expect(result.findings, layout).toEqual([]);
      expect(result.contentHeightPercent, layout).toBeGreaterThanOrEqual(70);
      expect(Math.abs(result.topBandPx - result.bottomBandPx), layout).toBeLessThanOrEqual(
        0.15 * (safe.bottom - safe.top),
      );
    }
  });

  it("full-screen layouts reach from the top margin to the footer and stay inside the safe area", () => {
    for (const layout of EPISODE_LAYOUT_IDS.filter((id) => isFullLayout(id))) {
      const boxes = episodeBoxes(layout).filter((b) => !b.caption);
      const top = Math.min(...boxes.map((b) => b.box.top));
      const bottom = Math.max(...boxes.map((b) => b.box.bottom));
      expect(top, layout).toBeLessThanOrEqual(200);
      // Presenter layouts intentionally stop above the caption band; their lower frame is reserved for speech and UI.
      expect(bottom, layout).toBeGreaterThanOrEqual(layout.startsWith("presenter-") ? 1150 : 1500);
      for (const b of boxes) {
        expect(b.box.left, layout).toBeGreaterThanOrEqual(100);
        expect(b.box.right, layout).toBeLessThanOrEqual(980);
      }
    }
  });

  it("fails the old artifact scene on face occlusion and overlap area", () => {
    const boxes = slotBoxes("artifact", theme.safeZones, { width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
    const guarded: EpisodeLayoutBox[] = boxes.map((box) => ({
      id: box.id,
      box,
      face: box.id === "character",
      faceBox: box.id === "character" ? faceRegion(box) : undefined,
      caption: box.id === "caption",
    }));
    const result = episodeLayoutGuard(() => guarded, [0], {
      declaredOverlaps: DECLARED_OVERLAPS.artifact ?? [],
      safe,
      canvasHeight: CANVAS_HEIGHT,
    });
    const codes = result.findings.map((finding) => finding.code);
    expect(codes).toContain("LAYOUT_FACE_OCCLUDED");
    expect(codes).toContain("LAYOUT_OVERLAP_TOO_LARGE");
    expect(result.worstOverlapOfSmallerBoxPercent).toBeGreaterThan(8);
  });

  it("fails a caption that leaves the band and content that is too short", () => {
    const short: EpisodeLayoutBox[] = [
      { id: "a", box: { left: 100, right: 500, top: 400, bottom: 700 } },
      { id: "caption", box: { left: 60, right: 950, top: 900, bottom: 1100 }, caption: true },
    ];
    const result = episodeLayoutGuard(() => short, [0], { safe, canvasHeight: CANVAS_HEIGHT });
    const codes = result.findings.map((finding) => finding.code);
    expect(codes).toContain("LAYOUT_UNDERUSED");
    expect(codes).toContain("LAYOUT_CAPTION_OUTSIDE_BAND");
  });
});
