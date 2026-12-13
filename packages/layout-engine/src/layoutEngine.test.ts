// Layout Engine tests
import { describe, it, expect } from 'vitest';
import { SAFE, slotBbox, componentBbox, minGap, insideSafe, textBoxesGapOk, overlapGuard, layoutOverlapGuard } from './layoutEngine';

describe('layoutEngine', () => {
  describe('SAFE rectangle', () => {
    it('has correct dimensions', () => {
      expect(SAFE.width).toBe(890);
      expect(SAFE.height).toBe(1210);
    });
  });

  describe('slotBbox', () => {
    it('computes bbox from SlotDef fractions', () => {
      const def: { slotWidthPx: number; slotHeightPx: number; xFrac: number; yFrac: number } = {
        slotWidthPx: 0.5, slotHeightPx: 0.3, xFrac: 0.1, yFrac: 0.2
      };
      const { left, right, top, bottom } = slotBbox(def, SAFE.width, SAFE.height);
      expect(left).toBe(SAFE.left + SAFE.width * 0.1);
      expect(right).toBe(SAFE.left + SAFE.width * 0.1 + SAFE.width * 0.5);
      expect(top).toBe(SAFE.top + SAFE.height * 0.2);
      expect(bottom).toBe(SAFE.top + SAFE.height * 0.2 + SAFE.height * 0.3);
    });
  });

  describe('componentBbox', () => {
    it('computes component bbox', () => {
      const { left, right, top, bottom, centerX, centerY } = componentBbox(
        100, 200, 50, 60, SAFE.left, SAFE.top
      );
      expect(left).toBe(SAFE.left + 100);
      expect(right).toBe(SAFE.left + 100 + 50);
      expect(top).toBe(SAFE.top + 200);
      expect(bottom).toBe(SAFE.top + 200 + 60);
      expect(centerX).toBe(SAFE.left + 100 + 25);
      expect(centerY).toBe(SAFE.top + 200 + 30);
    });
  });

  describe('minGap', () => {
    it('returns positive gap for separated boxes', () => {
      const a = { left: 0, right: 10, top: 0, bottom: 10 };
      const b = { left: 20, right: 30, top: 0, bottom: 10 };
      expect(minGap(a, b)).toBe(10);
    });

    it('returns negative gap for overlapping boxes', () => {
      const a = { left: 0, right: 20, top: 0, bottom: 20 };
      const b = { left: 10, right: 30, top: 10, bottom: 30 };
      expect(minGap(a, b)).toBeLessThan(0);
    });
  });

  describe('insideSafe', () => {
    it('returns true for box inside SAFE', () => {
      const box = { left: 100, right: 200, top: 300, bottom: 400 };
      expect(insideSafe(box)).toBe(true);
    });

    it('returns false for box outside SAFE', () => {
      const box = { left: -100, right: -50, top: 0, bottom: 100 };
      expect(insideSafe(box)).toBe(false);
    });
  });

  describe('textBoxesGapOk', () => {
    it('returns true when texts have sufficient gap', () => {
      const texts = [
        { left: 0, right: 10, top: 0, bottom: 10 },
        { left: 40, right: 50, top: 0, bottom: 10 }
      ];
      expect(textBoxesGapOk(texts, 24)).toBe(true);
    });

    it('returns false when texts overlap', () => {
      const texts = [
        { left: 0, right: 20, top: 0, bottom: 20 },
        { left: 10, right: 30, top: 10, bottom: 30 }
      ];
      expect(textBoxesGapOk(texts, 24)).toBe(false);
    });
  });

  describe('overlapGuard', () => {
    it('reports no overlap for disjoint boxes', () => {
      const getBox = (id: string) => ({
        left: id === 'a' ? 0 : 100,
        right: id === 'a' ? 50 : 150,
        top: 0,
        bottom: 50
      });
      const report = overlapGuard(['a', 'b'], getBox, [0]);
      expect(report.worstOverlapPercent).toBe(0);
      expect(report.smallestGapPx).toBe(50);
    });
  });

  describe('layoutOverlapGuard', () => {
    const title = { left: 60, right: 500, top: 290, bottom: 600 };
    const body = { left: 600, right: 900, top: 290, bottom: 600 };
    const overlapping = { left: 400, right: 800, top: 290, bottom: 600 };

    it('flags an undeclared overlap that only appears after frame 0', () => {
      const result = layoutOverlapGuard(
        (frame) => [
          { id: 'title', box: title },
          { id: 'body', box: frame === 0 ? body : overlapping }
        ],
        [0, 45, 90]
      );
      expect(result.findings.map((finding) => finding.code)).toContain('LAYOUT_UNDECLARED_OVERLAP');
      expect(result.findings.every((finding) => finding.frame > 0)).toBe(true);
      expect(result.framesSampled).toBe(3);
      expect(result.worstOverlapPercent).toBeGreaterThan(0);
    });

    it('allows a pair the scene declares', () => {
      const result = layoutOverlapGuard(
        () => [
          { id: 'character', box: title },
          { id: 'prop', box: overlapping }
        ],
        [10, 60],
        { declaredOverlaps: [['character', 'prop']] }
      );
      expect(result.findings).toHaveLength(0);
    });

    it('flags boxes outside the safe rectangle', () => {
      const result = layoutOverlapGuard(
        () => [{ id: 'caption', box: { left: 0, right: 1080, top: 1700, bottom: 1880 } }],
        [0]
      );
      expect(result.allInsideSafe).toBe(false);
      expect(result.findings[0].code).toBe('LAYOUT_OUTSIDE_SAFE');
    });
  });
});
import { episodeLayoutGuard, CAPTION_CLEARANCE_PX, type EpisodeLayoutBox } from './layoutEngine';

describe('caption collision rules', () => {
  const safe = { left: 60, right: 950, top: 290, bottom: 1500 };
  // Old scene 5 ("stat-compare") geometry: slots were fractions of the whole safe
  // rectangle and the caption band was 55-75% of the canvas (y 1056-1440).
  const oldScene5: EpisodeLayoutBox[] = [
    { id: 'stat', box: { left: 60, right: 558, top: 459, bottom: 921 } },
    { id: 'source', box: { left: 60, right: 558, top: 943, bottom: 1161 } },
    { id: 'character', box: { left: 594, right: 950, top: 459, bottom: 1331 }, face: true,
      faceBox: { left: 594, right: 950, top: 459, bottom: 721 } },
    { id: 'caption', box: { left: 154, right: 856, top: 1230, bottom: 1353 }, caption: true },
  ];

  it('fails the old scene 5 with a caption collision and a character covered by the caption', () => {
    const result = episodeLayoutGuard(() => oldScene5, [0], {
      safe, canvasHeight: 1920, captionBand: { top: 0.55, bottom: 0.75 },
    });
    const codes = result.findings.map((f) => f.code);
    expect(codes).toContain('LAYOUT_CAPTION_COLLISION');
    expect(codes).toContain('LAYOUT_CAPTION_COVERS_CHARACTER');
  });

  it('accepts content that ends at least 24 px above the band', () => {
    const bandTop = 1920 * 0.62;
    const ok: EpisodeLayoutBox[] = [
      { id: 'a', box: { left: 60, right: 500, top: 413, bottom: bandTop - CAPTION_CLEARANCE_PX } },
      { id: 'caption', box: { left: 154, right: 856, top: 1283, bottom: 1406 }, caption: true },
    ];
    const result = episodeLayoutGuard(() => ok, [0], { safe, canvasHeight: 1920 });
    expect(result.findings.map((f) => f.code)).not.toContain('LAYOUT_CAPTION_COLLISION');
    expect(result.findings.map((f) => f.code)).not.toContain('LAYOUT_CAPTION_COVERS_CHARACTER');
  });

  it('flags a box 10 px above the band as too close', () => {
    const bandTop = 1920 * 0.62;
    const tooClose: EpisodeLayoutBox[] = [
      { id: 'a', box: { left: 60, right: 500, top: 413, bottom: bandTop - 10 } },
    ];
    const result = episodeLayoutGuard(() => tooClose, [0], { safe, canvasHeight: 1920 });
    expect(result.findings.map((f) => f.code)).toContain('LAYOUT_CAPTION_COLLISION');
  });
});
