/** Declarative slots. Every scene kind names its regions; geometry is derived. */

import type { KitSafeZones } from "./theme.js";

export type SceneKind = "hook" | "context" | "chart" | "quote" | "artifact" | "source-card" | "payoff";

export interface SlotDef {
  /** Fractions of the safe rectangle. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SlotBox extends Box {
  id: string;
  kind: SceneKind;
}

export const SCENE_KINDS: SceneKind[] = [
  "hook",
  "context",
  "chart",
  "quote",
  "artifact",
  "source-card",
  "payoff",
];

const CAPTION: SlotDef = { x: 0, y: 0.86, width: 1, height: 0.14 };

export const SCENE_SLOTS: Record<SceneKind, Record<string, SlotDef>> = {
  hook: {
    title: { x: 0, y: 0.04, width: 0.52, height: 0.52 },
    subtitle: { x: 0, y: 0.58, width: 0.5, height: 0.16 },
    character: { x: 0.54, y: 0.05, width: 0.46, height: 0.78 },
    caption: CAPTION,
  },
  context: {
    title: { x: 0.49, y: 0.06, width: 0.51, height: 0.28 },
    body: { x: 0.49, y: 0.38, width: 0.51, height: 0.36 },
    character: { x: 0, y: 0.05, width: 0.44, height: 0.78 },
    caption: CAPTION,
  },
  chart: {
    title: { x: 0, y: 0.02, width: 1, height: 0.15 },
    chart: { x: 0, y: 0.19, width: 1, height: 0.48 },
    note: { x: 0, y: 0.69, width: 1, height: 0.1 },
    caption: CAPTION,
  },
  quote: {
    mark: { x: 0.02, y: 0.02, width: 0.2, height: 0.18 },
    quote: { x: 0, y: 0.22, width: 1, height: 0.4 },
    attribution: { x: 0.12, y: 0.66, width: 0.76, height: 0.1 },
    caption: CAPTION,
  },
  artifact: {
    title: { x: 0, y: 0.05, width: 0.38, height: 0.3 },
    body: { x: 0, y: 0.38, width: 0.38, height: 0.32 },
    character: { x: 0.42, y: 0.07, width: 0.5, height: 0.76 },
    prop: { x: 0.5, y: 0.26, width: 0.44, height: 0.48 },
    caption: CAPTION,
  },
  "source-card": {
    title: { x: 0, y: 0.02, width: 1, height: 0.18 },
    body: { x: 0, y: 0.24, width: 1, height: 0.28 },
    source: { x: 0.06, y: 0.58, width: 0.88, height: 0.24 },
    caption: CAPTION,
  },
  payoff: {
    title: { x: 0, y: 0.03, width: 1, height: 0.33 },
    character: { x: 0.25, y: 0.38, width: 0.5, height: 0.46 },
    caption: CAPTION,
  },
};

/** Pairs that may overlap by design (e.g. a document held in front of the body). */
export const DECLARED_OVERLAPS: Partial<Record<SceneKind, Array<[string, string]>>> = {
  artifact: [["character", "prop"]],
};

export function slotBoxes(kind: SceneKind, zones: KitSafeZones, canvas = { width: 1080, height: 1920 }): SlotBox[] {
  const width = canvas.width - zones.leftPx - zones.rightPx;
  const height = canvas.height - zones.topPx - zones.bottomPx;
  return Object.entries(SCENE_SLOTS[kind]).map(([id, def]) => {
    const left = Math.round(zones.leftPx + def.x * width);
    const top = Math.round(zones.topPx + def.y * height);
    const boxWidth = Math.round(def.width * width);
    const boxHeight = Math.round(def.height * height);
    return {
      id,
      kind,
      left,
      right: left + boxWidth,
      top,
      bottom: top + boxHeight,
    };
  });
}
