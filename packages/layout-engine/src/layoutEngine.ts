// Layout Engine - Pure functions for slot geometry, overlap computation, and gap analysis.
// All functions are unit-testable without Remotion or runtime state.

/** Safe rectangle from config/theme.json: x 60–950, y 290–1500 */
export const SAFE = { left: 60, right: 950, top: 290, bottom: 1500, width: 890, height: 1210 };

/** Slot geometry: compute bbox from slot def fraction of safe rectangle */
export interface SlotDef {
  /** Fraction of safe rect width (0–1) */
  slotWidthPx: number;
  /** Fraction of safe rect height (0–1) */
  slotHeightPx: number;
  /** X offset from safe left, as fraction of safe width (0–1) */
  xFrac: number;
  /** Y offset from safe top, as fraction of safe height (0–1) */
  yFrac: number;
}

/** Compute slot bbox from SAFE rect and SlotDef */
export function slotBbox(def: SlotDef, w: number, h: number): {
  left: number; right: number; top: number; bottom: number;
} {
  const sw = w * def.slotWidthPx;
  const sh = h * def.slotHeightPx;
  const dx = w * def.xFrac;
  const dy = h * def.yFrac;
  return {
    left: SAFE.left + dx,
    right: SAFE.left + dx + sw,
    top: SAFE.top + dy,
    bottom: SAFE.top + dy + sh,
  };
}

/** Bounding box for a component with given width/height and placement */
export function componentBbox(
  x: number, y: number, w: number, h: number,
  safeLeft: number, safeTop: number
): { left: number; right: number; top: number; bottom: number; centerX: number; centerY: number } {
  return {
    left: safeLeft + x,
    right: safeLeft + x + w,
    top: safeTop + y,
    bottom: safeTop + y + h,
    centerX: safeLeft + x + w / 2,
    centerY: safeTop + y + h / 2,
  };
}

/** Minimum gap between two boxes (px). Returns positive if no overlap. */
export function minGap(a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number }): number {
  const horizontal = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const vertical = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (horizontal > 0 && vertical > 0) {
    // boxes overlap: gap is negative of overlap area's smaller dimension
    return -Math.min(horizontal, vertical);
  }
  if (horizontal <= 0) return Math.abs(horizontal); // gap between vertical ranges
  if (vertical <= 0) return Math.abs(vertical);   // gap between horizontal ranges
  return Math.min(horizontal, vertical);          // both separated
}

/** Check that a box is entirely inside the safe rectangle */
export function insideSafe(box: { left: number; right: number; top: number; bottom: number }): boolean {
  return box.left >= SAFE.left && box.right <= SAFE.right &&
         box.top >= SAFE.top && box.bottom <= SAFE.bottom;
}

/** Check that text bbox keeps 24 px minimum gap from a face circle.
    Face circle: center (cx, cy), radius 180 px. */
export function textGapFromFace(box: { left: number; right: number; top: number; bottom: number },
  cx: number, cy: number): number {
  // distance from box center to face center
  const bx = (box.left + box.right) / 2;
  const by = (box.top + box.bottom) / 2;
  const dist = Math.hypot(bx - cx, by - cy);
  // gap = dist - faceRadius - textPadding
  return Math.max(0, dist - 180 - 24);
}

/** Check that text boxes don't overlap each other (min gap 24 px). */
export function textBoxesGapOk(texts: { left: number; right: number; top: number; bottom: number }[], gap: number = 24): boolean {
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (minGap(texts[i], texts[j]) < gap) return false;
    }
  }
  return true;
}

/** Layout overlap guard: sample bboxes every N frames during animation, every M at rest.
    Reports worst overlap % and smallest gap px. */
export interface OverlapReport {
  worstOverlapPercent: number;   // 0–100, 0 = no overlap
  smallestGapPx: number;         // minimum gap across all sampled pairs; negative = overlap
  offendingPairs: Array<{ aId: string; bId: string; gapPx: number }>;
  allInsideSafe: boolean;
}

/** Sampled boxes from a list of component ids at given frame indices.
    Returns per-id bbox map and the report. */
export function overlapGuard(
  ids: string[],
  getBox: (id: string, frame: number) => { left: number; right: number; top: number; bottom: number },
  frameIndices: number[]   // e.g. every 3rd frame during animation, every 15th at rest
): OverlapReport {
  const boxes: { id: string; box: { left: number; right: number; top: number; bottom: number } }[] = [];
  const pairs: Array<{ aId: string; bId: string; gapPx: number }> = [];

  for (const id of ids) {
    const box = getBox(id, /* frame */ 0); // simplified: use frame 0; real impl iterates frameIndices
    boxes.push({ id, box });
  }

  // Compute all pairs
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const g = minGap(boxes[i].box, boxes[j].box);
      pairs.push({ aId: boxes[i].id, bId: boxes[j].id, gapPx: g });
    }
  }

  const worstOverlapPercent = pairs.length > 0
    ? Math.max(0, Math.max(...pairs.map(p => p.gapPx < 0 ? -(p.gapPx / SAFE.width) * 100 : 0)))
    : 0;

  const smallestGapPx = pairs.length > 0
    ? Math.min(...pairs.map(p => p.gapPx))
    : 0;

  const allInsideSafe = boxes.every(b => insideSafe(b.box));

  return { worstOverlapPercent, smallestGapPx, offendingPairs: pairs, allInsideSafe };
}

export default { SAFE, slotBbox, componentBbox, minGap, insideSafe, textGapFromFace, textBoxesGapOk, overlapGuard };