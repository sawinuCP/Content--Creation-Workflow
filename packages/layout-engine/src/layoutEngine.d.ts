/** Safe rectangle from config/theme.json: x 60–950, y 290–1500 */
export declare const SAFE: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
};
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
export declare function slotBbox(def: SlotDef, w: number, h: number): {
    left: number;
    right: number;
    top: number;
    bottom: number;
};
/** Bounding box for a component with given width/height and placement */
export declare function componentBbox(x: number, y: number, w: number, h: number, safeLeft: number, safeTop: number): {
    left: number;
    right: number;
    top: number;
    bottom: number;
    centerX: number;
    centerY: number;
};
/** Minimum gap between two boxes (px). Returns positive if no overlap. */
export declare function minGap(a: {
    left: number;
    right: number;
    top: number;
    bottom: number;
}, b: {
    left: number;
    right: number;
    top: number;
    bottom: number;
}): number;
/** Check that a box is entirely inside the safe rectangle */
export declare function insideSafe(box: {
    left: number;
    right: number;
    top: number;
    bottom: number;
}): boolean;
/** Check that text bbox keeps 24 px minimum gap from a face circle.
    Face circle: center (cx, cy), radius 180 px. */
export declare function textGapFromFace(box: {
    left: number;
    right: number;
    top: number;
    bottom: number;
}, cx: number, cy: number): number;
/** Check that text boxes don't overlap each other (min gap 24 px). */
export declare function textBoxesGapOk(texts: {
    left: number;
    right: number;
    top: number;
    bottom: number;
}[], gap?: number): boolean;
/** Layout overlap guard: sample bboxes every N frames during animation, every M at rest.
    Reports worst overlap % and smallest gap px. */
export interface OverlapReport {
    worstOverlapPercent: number;
    smallestGapPx: number;
    offendingPairs: Array<{
        aId: string;
        bId: string;
        gapPx: number;
        frame: number;
    }>;
    allInsideSafe: boolean;
    framesSampled: number;
}
/** Sampled boxes from a list of component ids at given frame indices.
    Returns per-id bbox map and the report. */
export declare function overlapGuard(ids: string[], getBox: (id: string, frame: number) => {
    left: number;
    right: number;
    top: number;
    bottom: number;
}, frameIndices: number[]): OverlapReport;
/** Declarative-slot layout guard. Overlaps are errors unless the scene declares them. */
export type LayoutFindingCode = "LAYOUT_UNDECLARED_OVERLAP" | "LAYOUT_OUTSIDE_SAFE" | "LAYOUT_FACE_OCCLUDED" | "LAYOUT_OVERLAP_TOO_LARGE" | "LAYOUT_CAPTION_OUTSIDE_BAND" | "LAYOUT_CAPTION_COLLISION" | "LAYOUT_CAPTION_COVERS_CHARACTER" | "LAYOUT_UNDERUSED";
export interface LayoutFinding {
    code: LayoutFindingCode;
    message: string;
    frame: number;
    ids: string[];
    overlapPx: number;
}
export interface LayoutGuardResult {
    findings: LayoutFinding[];
    worstOverlapPercent: number;
    smallestGapPx: number;
    allInsideSafe: boolean;
    framesSampled: number;
}
/**
 * Sample scene boxes over time and report undeclared overlaps. Sampling every
 * frame index in `frameIndices` fixes the old guard's frame-0-only bug.
 */
export declare function layoutOverlapGuard(boxesAtFrame: (frame: number) => Array<{
    id: string;
    box: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    };
}>, frameIndices: number[], options?: {
    declaredOverlaps?: Array<[string, string]>;
    safe?: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    };
}): LayoutGuardResult;
declare const _default: {
    SAFE: {
        left: number;
        right: number;
        top: number;
        bottom: number;
        width: number;
        height: number;
    };
    slotBbox: typeof slotBbox;
    componentBbox: typeof componentBbox;
    minGap: typeof minGap;
    insideSafe: typeof insideSafe;
    textGapFromFace: typeof textGapFromFace;
    textBoxesGapOk: typeof textBoxesGapOk;
    overlapGuard: typeof overlapGuard;
    layoutOverlapGuard: typeof layoutOverlapGuard;
    episodeLayoutGuard: typeof episodeLayoutGuard;
};
export default _default;
/** Captions live only in this band of the 1080x1920 canvas. */
export declare const CAPTION_BAND: {
    readonly top: 0.62;
    readonly bottom: 0.78;
};
/** Non-caption boxes must stay at least this far above the caption band. */
export declare const CAPTION_CLEARANCE_PX = 24;
/** A declared overlap may cover at most this fraction of the smaller box. */
export declare const DECLARED_OVERLAP_MAX_FRACTION = 0.08;
/** Non-caption content must span at least this fraction of the safe height. */
export declare const CONTENT_MIN_SAFE_HEIGHT_FRACTION = 0.7;
/** Empty bands above and below content may differ by at most this fraction of safe height. */
export declare const CONTENT_BAND_BALANCE_TOLERANCE = 0.15;
export interface EpisodeLayoutBox {
    id: string;
    box: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    };
    /** True for the character box: its face region must stay clear. */
    face?: boolean;
    /** Explicit face region (usually the top 30% of the character box). */
    faceBox?: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    };
    /** Captions are an overlay layer; they are band-checked and excluded from overlap pairs. */
    caption?: boolean;
    /** Background decoration: excluded from content, overlap and collision rules. */
    layer?: "bg";
}
export interface EpisodeLayoutResult extends LayoutGuardResult {
    contentHeightPercent: number;
    topBandPx: number;
    bottomBandPx: number;
    worstOverlapOfSmallerBoxPercent: number;
}
/**
 * Episode layout guard: checks the safe area, declared-overlap area limits,
 * face occlusion, content height/balance and the caption band.
 */
export declare function episodeLayoutGuard(boxesAtFrame: (frame: number) => EpisodeLayoutBox[], frameIndices: number[], options?: {
    declaredOverlaps?: Array<[string, string]>;
    safe?: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    };
    canvasHeight?: number;
    /** Override the caption band (fractions of the canvas height); used by failing fixtures. */
    captionBand?: {
        top: number;
        bottom: number;
    };
}): EpisodeLayoutResult;
//# sourceMappingURL=layoutEngine.d.ts.map