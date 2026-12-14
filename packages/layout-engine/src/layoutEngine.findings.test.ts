import { describe, it, expect } from "vitest";
import {
  checkCaptionCollision,
  checkCaptionCoversCharacter,
  captionBandGap,
  captionCoversCharacters,
  LAYOUT_CAPTION_COLLISION,
  LAYOUT_CAPTION_COVERS_CHARACTER,
} from "./layoutEngine";

// Mock caption band and boxes for testing
const MOCK_CAPTION_BAND = { left: 100, right: 1100, top: 180, bottom: 260 };

describe("LAYOUT_CAPTION_COLLISION", () => {
  it("should detect collision when box intersects caption band", () => {
    const box = { left: 100, right: 1100, top: 180, bottom: 260 };
    const result = checkCaptionCollision(MOCK_CAPTION_BAND, box);
    expect(result.code).toBe(LAYOUT_CAPTION_COLLISION);
    expect(result.intersects).toBe(true);
    expect(result.gapPx).toBe(0);
  });

  it("should detect collision when box is 24px inside caption band", () => {
    const box = { left: 120, right: 1080, top: 200, bottom: 240 };
    const result = checkCaptionCollision(MOCK_CAPTION_BAND, box);
    expect(result.code).toBe(LAYOUT_CAPTION_COLLISION);
    expect(result.gapPx).toBeLessThanOrEqual(24);
  });

  it("should not fire when box is well clear of caption band", () => {
    const box = { left: 50, right: 90, top: 200, bottom: 240 };
    const result = checkCaptionCollision(MOCK_CAPTION_BAND, box);
    expect(result.code).toBe(LAYOUT_CAPTION_COLLISION);
    expect(result.gapPx).toBeGreaterThan(24);
  });

  it("should detect collision when box is above caption band with small gap", () => {
    const box = { left: 100, right: 1100, top: 150, bottom: 170 };
    const result = checkCaptionCollision(MOCK_CAPTION_BAND, box);
    expect(result.code).toBe(LAYOUT_CAPTION_COLLISION);
    expect(result.gapPx).toBeLessThan(24);
  });
});

describe("LAYOUT_CAPTION_COVERS_CHARACTER", () => {
  it("should detect when caption band covers character box", () => {
    const charBox = { left: 100, right: 200, top: 180, bottom: 260 };
    const result = checkCaptionCoversCharacter(MOCK_CAPTION_BAND, charBox);
    expect(result.code).toBe(LAYOUT_CAPTION_COVERS_CHARACTER);
    expect(result.intersects).toBe(true);
  });

  it("should not detect when character box is entirely above caption band", () => {
    const charBox = { left: 100, right: 200, top: 50, bottom: 100 };
    const result = checkCaptionCoversCharacter(MOCK_CAPTION_BAND, charBox);
    expect(result.code).toBe(LAYOUT_CAPTION_COVERS_CHARACTER);
    expect(result.intersects).toBe(false);
  });

  it("should not detect when character box is entirely below caption band", () => {
    const charBox = { left: 100, right: 200, top: 300, bottom: 400 };
    const result = checkCaptionCoversCharacter(MOCK_CAPTION_BAND, charBox);
    expect(result.code).toBe(LAYOUT_CAPTION_COVERS_CHARACTER);
    expect(result.intersects).toBe(false);
  });

  it("should check multiple character boxes", () => {
    const charBoxes = [
      { left: 50, right: 100, top: 50, bottom: 100 }, // above
      { left: 100, right: 200, top: 180, bottom: 260 }, // intersects
      { left: 100, right: 200, top: 300, bottom: 400 }, // below
    ];
    const result = captionCoversCharacters(MOCK_CAPTION_BAND, charBoxes);
    expect(result.code).toBe(LAYOUT_CAPTION_COVERS_CHARACTER);
    expect(result.intersectsAny).toBe(true);
    expect(result.details.length).toBe(3);
    expect(result.details[0].intersects).toBe(false);
    expect(result.details[1].intersects).toBe(true);
    expect(result.details[2].intersects).toBe(false);
  });

  it("should return no intersections when all boxes are clear", () => {
    const charBoxes = [
      { left: 50, right: 100, top: 50, bottom: 100 },
      { left: 100, right: 200, top: 300, bottom: 400 },
    ];
    const result = captionCoversCharacters(MOCK_CAPTION_BAND, charBoxes);
    expect(result.code).toBe(LAYOUT_CAPTION_COVERS_CHARACTER);
    expect(result.intersectsAny).toBe(false);
    expect(result.details.length).toBe(2);
    expect(result.details.every((d) => d.intersects === false)).toBe(true);
  });
});

describe("captionBandGap", () => {
  it("returns positive gap when boxes are separated", () => {
    const box = { left: 50, right: 90, top: 200, bottom: 240 };
    const gap = captionBandGap(MOCK_CAPTION_BAND, box);
    expect(gap).toBeGreaterThan(0);
  });

  it("returns 0 when boxes overlap", () => {
    const box = { left: 100, right: 1100, top: 180, bottom: 260 };
    const gap = captionBandGap(MOCK_CAPTION_BAND, box);
    expect(gap).toBe(0);
  });

  it("returns negative gap when box intersects caption band", () => {
    const box = { left: 100, right: 1100, top: 100, bottom: 300 };
    const gap = captionBandGap(MOCK_CAPTION_BAND, box);
    expect(gap).toBeLessThan(0);
  });
});
