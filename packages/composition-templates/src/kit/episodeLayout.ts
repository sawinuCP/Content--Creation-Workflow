/**
 * Episode-D layouts. Every layout is a closed set of named slots. The storyboard
 * names a component and a slot; the loader refuses unknown names or reused
 * slots. Non-caption content stays above the caption band and the character's
 * face region (top 30% of its box) is kept clear.
 */

import type { KitSafeZones } from "./theme.js";

export type EpisodeLayoutId =
  | "hook-number"
  | "context-chart"
  | "percent-phone"
  | "punchline-laptop"
  | "stat-compare"
  | "callout"
  | "cta-question"
  | "hero"
  | "duo"
  | "hero-side"
  | "presenter-left"
  | "presenter-right";

export interface EpisodeSlotDef {
  /** Fractions of the safe rectangle, except the caption box. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Full-screen layouts give top/bottom as canvas pixels (y and height are then ignored). */
  topPx?: number;
  bottomPx?: number;
}

/**
 * Full-screen layouts use the whole 1080x1920 canvas: content above the caption band,
 * a footer strip below it, and (hero-side) a large character whose legs pass behind the captions.
 * The D layouts keep the older "content above captions only" arrangement.
 */
export const FULL_LAYOUT_IDS: EpisodeLayoutId[] = ["hero", "duo", "hero-side", "presenter-left", "presenter-right"];
export const isFullLayout = (layout: string): boolean => (FULL_LAYOUT_IDS as string[]).includes(layout);
/** The scene art is moved down by this much for full layouts so the floor sits near the bottom of the frame. */
export const FULL_FLOOR_SHIFT = 520;
/** Content in full layouts starts below the platform's top UI. */
/** Side margin of full-screen slots: 1.09x punch about the centre moves a 100 px edge to about 45 px. */
export const FULL_SIDE_MARGIN = 100;
/** Safe rectangle for foreground boxes in full-screen layouts (artwork may still fill the canvas). */
export const FULL_SAFE_AREA = { left: FULL_SIDE_MARGIN, right: 1080 - FULL_SIDE_MARGIN, top: 150, bottom: 1800 } as const;
export const FULL_TOP_PX = 160;
/** Footer strip sits under the caption band and above the platform's bottom UI. */
export const FOOTER_TOP_PX = 1540;
export const FOOTER_BOTTOM_PX = 1790;

export const EPISODE_LAYOUT_IDS: EpisodeLayoutId[] = [
  "hook-number",
  "context-chart",
  "percent-phone",
  "punchline-laptop",
  "stat-compare",
  "callout",
  "cta-question",
  "hero",
  "duo",
  "hero-side",
  "presenter-left",
  "presenter-right",
];

/**
 * Non-caption content spans 14%-86% of the content area (safe top down to the
 * caption band minus 24 px), so the union covers 72% of it with balanced 14%
 * empty bands top and bottom. The
 * character occupies the right column; content keeps to the left so it never
 * touches the face region (top 30% of the character box). Captions are an
 * overlay in the 55-75% canvas band and are not part of these slots.
 */
export const EPISODE_LAYOUTS: Record<EpisodeLayoutId, Record<string, EpisodeSlotDef>> = {
  "hook-number": {
    number: { x: 0, y: 0.14, width: 0.56, height: 0.42 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  "context-chart": {
    chart: { x: 0, y: 0.14, width: 0.56, height: 0.4 },
    source: { x: 0, y: 0.56, width: 0.56, height: 0.16 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  "percent-phone": {
    percent: { x: 0, y: 0.14, width: 0.56, height: 0.42 },
    phone: { x: 0, y: 0.58, width: 0.26, height: 0.16 },
    note: { x: 0.28, y: 0.58, width: 0.28, height: 0.16 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  "punchline-laptop": {
    punchline: { x: 0, y: 0.14, width: 0.56, height: 0.4 },
    laptop: { x: 0, y: 0.55, width: 0.36, height: 0.19 },
    mug: { x: 0.38, y: 0.58, width: 0.16, height: 0.16 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  "stat-compare": {
    stat: { x: 0, y: 0.14, width: 0.56, height: 0.38 },
    source: { x: 0, y: 0.54, width: 0.56, height: 0.18 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  callout: {
    callout: { x: 0, y: 0.14, width: 0.56, height: 0.36 },
    note: { x: 0, y: 0.52, width: 0.56, height: 0.2 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
  // Generic layouts: no character is required. "hero" is one big piece; "duo" stacks two; "hero-side" has an optional character.
  hero: {
    hero: { x: 0, y: 0, width: 1, height: 0, topPx: FULL_TOP_PX, bottomPx: 1150 },
    footer: { x: 0, y: 0, width: 1, height: 0, topPx: FOOTER_TOP_PX, bottomPx: FOOTER_BOTTOM_PX },
  },
  duo: {
    top: { x: 0, y: 0, width: 1, height: 0, topPx: FULL_TOP_PX, bottomPx: 640 },
    bottom: { x: 0, y: 0, width: 1, height: 0, topPx: 680, bottomPx: 1150 },
    footer: { x: 0, y: 0, width: 1, height: 0, topPx: FOOTER_TOP_PX, bottomPx: FOOTER_BOTTOM_PX },
  },
  // Card across the top, big character below it; the character's legs pass behind the captions.
  "hero-side": {
    hero: { x: 0, y: 0, width: 1, height: 0, topPx: FULL_TOP_PX, bottomPx: 640 },
    character: { x: 0.2, y: 0, width: 0.6, height: 0, topPx: 640, bottomPx: 1700 },
  },
  "presenter-left": {
    hero: { x: 0, y: 0, width: 1, height: 0, topPx: FULL_TOP_PX, bottomPx: 580 },
    character: { x: 0, y: 0, width: 0.43, height: 0, topPx: 590, bottomPx: 1150 },
    detail: { x: 0.48, y: 0, width: 0.52, height: 0, topPx: 650, bottomPx: 1110 },
  },
  "presenter-right": {
    hero: { x: 0, y: 0, width: 1, height: 0, topPx: FULL_TOP_PX, bottomPx: 580 },
    detail: { x: 0, y: 0, width: 0.52, height: 0, topPx: 650, bottomPx: 1110 },
    character: { x: 0.57, y: 0, width: 0.43, height: 0, topPx: 590, bottomPx: 1150 },
  },
  "cta-question": {
    question: { x: 0, y: 0.14, width: 0.56, height: 0.44 },
    subtitle: { x: 0, y: 0.6, width: 0.56, height: 0.12 },
    character: { x: 0.6, y: 0.14, width: 0.4, height: 0.72 },
  },
};

export interface EpisodeBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface EpisodeSlotBox extends EpisodeBox {
  id: string;
  layout: EpisodeLayoutId;
}

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;

/** 62-78% of the canvas height (D-024): content lives above it, captions never cover it. */
export const CAPTION_BAND = {
  top: Math.round(CANVAS_HEIGHT * 0.62),
  bottom: Math.round(CANVAS_HEIGHT * 0.78),
} as const;

/** Non-caption boxes keep this distance from the caption band. */
export const CAPTION_CLEARANCE = 24;

export function captionBox(): EpisodeBox {
  return { left: 60, right: CANVAS_WIDTH - 130, top: CAPTION_BAND.top, bottom: CAPTION_BAND.bottom };
}

export function episodeSlotBoxes(layout: EpisodeLayoutId, zones: KitSafeZones): EpisodeSlotBox[] {
  const defs = EPISODE_LAYOUTS[layout];
  if (!defs) throw new Error(`Unknown episode layout "${layout}"`);
  const width = CANVAS_WIDTH - zones.leftPx - zones.rightPx;
  // Slot fractions are relative to the content area: safe top down to the caption band minus clearance.
  const height = CAPTION_BAND.top - CAPTION_CLEARANCE - zones.topPx;
  return Object.entries(defs).map(([id, def]) => {
    const left = Math.round(zones.leftPx + def.x * width);
    if (def.topPx !== undefined && def.bottomPx !== undefined) {
      // Full-screen slots keep a margin that survives the punch-in and camera push (about 1.1x about the centre).
      const fullWidth = CANVAS_WIDTH - 2 * FULL_SIDE_MARGIN;
      const fullLeft = Math.round(FULL_SIDE_MARGIN + def.x * fullWidth);
      return { id, layout, left: fullLeft, right: fullLeft + Math.round(def.width * fullWidth), top: def.topPx, bottom: def.bottomPx };
    }
    const top = Math.round(zones.topPx + def.y * height);
    return {
      id,
      layout,
      left,
      right: left + Math.round(def.width * width),
      top,
      bottom: top + Math.round(def.height * height),
    };
  });
}

/** Top 30% of the character bbox is the face; no other box may touch it. */
export function faceRegion(character: EpisodeBox): EpisodeBox {
  const height = character.bottom - character.top;
  return { left: character.left, right: character.right, top: character.top, bottom: character.top + height * 0.3 };
}

export function intersectArea(a: EpisodeBox, b: EpisodeBox): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

export function boxArea(box: EpisodeBox): number {
  return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}
