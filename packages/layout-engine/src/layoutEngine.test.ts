// Layout Engine tests
import { describe, it, expect } from 'vitest';
import { SAFE, slotBbox, componentBbox, minGap, insideSafe, textBoxesGapOk, overlapGuard } from './layoutEngine';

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
});