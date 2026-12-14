// Layout Engine - Pure functions for slot geometry, overlap computation, and gap analysis.
// All functions are unit-testable without Remotion or runtime state.
/** Safe rectangle from config/theme.json: x 60–950, y 290–1500 */
export const SAFE = { left: 60, right: 950, top: 290, bottom: 1500, width: 890, height: 1210 };
/** Compute slot bbox from SAFE rect and SlotDef */
export function slotBbox(def, w, h) {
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
export function componentBbox(x, y, w, h, safeLeft, safeTop) {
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
export function minGap(a, b) {
    const horizontal = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const vertical = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (horizontal > 0 && vertical > 0) {
        // boxes overlap: gap is negative of overlap area's smaller dimension
        return -Math.min(horizontal, vertical);
    }
    if (horizontal <= 0)
        return Math.abs(horizontal); // gap between vertical ranges
    if (vertical <= 0)
        return Math.abs(vertical); // gap between horizontal ranges
    return Math.min(horizontal, vertical); // both separated
}
/** Check that a box is entirely inside the safe rectangle */
export function insideSafe(box) {
    return box.left >= SAFE.left && box.right <= SAFE.right &&
        box.top >= SAFE.top && box.bottom <= SAFE.bottom;
}
/** Check that text bbox keeps 24 px minimum gap from a face circle.
    Face circle: center (cx, cy), radius 180 px. */
export function textGapFromFace(box, cx, cy) {
    // distance from box center to face center
    const bx = (box.left + box.right) / 2;
    const by = (box.top + box.bottom) / 2;
    const dist = Math.hypot(bx - cx, by - cy);
    // gap = dist - faceRadius - textPadding
    return Math.max(0, dist - 180 - 24);
}
/** Check that text boxes don't overlap each other (min gap 24 px). */
export function textBoxesGapOk(texts, gap = 24) {
    for (let i = 0; i < texts.length; i++) {
        for (let j = i + 1; j < texts.length; j++) {
            if (minGap(texts[i], texts[j]) < gap)
                return false;
        }
    }
    return true;
}
/** Sampled boxes from a list of component ids at given frame indices.
    Returns per-id bbox map and the report. */
export function overlapGuard(ids, getBox, frameIndices // e.g. every 3rd frame during animation, every 15th at rest
) {
    const frames = frameIndices.length > 0 ? frameIndices : [0];
    const pairs = [];
    let allInsideSafe = true;
    for (const frame of frames) {
        const boxes = ids.map((id) => ({ id, box: getBox(id, frame) }));
        for (let i = 0; i < boxes.length; i++) {
            if (!insideSafe(boxes[i].box))
                allInsideSafe = false;
            for (let j = i + 1; j < boxes.length; j++) {
                pairs.push({ aId: boxes[i].id, bId: boxes[j].id, gapPx: minGap(boxes[i].box, boxes[j].box), frame });
            }
        }
    }
    const worstOverlapPercent = pairs.length > 0
        ? Math.max(0, Math.max(...pairs.map(p => p.gapPx < 0 ? -(p.gapPx / SAFE.width) * 100 : 0)))
        : 0;
    const smallestGapPx = pairs.length > 0
        ? Math.min(...pairs.map(p => p.gapPx))
        : 0;
    return { worstOverlapPercent, smallestGapPx, offendingPairs: pairs, allInsideSafe, framesSampled: frames.length };
}
function pairKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
}
/**
 * Sample scene boxes over time and report undeclared overlaps. Sampling every
 * frame index in `frameIndices` fixes the old guard's frame-0-only bug.
 */
export function layoutOverlapGuard(boxesAtFrame, frameIndices, options = {}) {
    const declared = new Set((options.declaredOverlaps ?? []).map(([a, b]) => pairKey(a, b)));
    const safe = options.safe ?? SAFE;
    const frames = frameIndices.length > 0 ? frameIndices : [0];
    const findings = [];
    let worstOverlap = 0;
    let smallestGap = Number.POSITIVE_INFINITY;
    let allInsideSafe = true;
    for (const frame of frames) {
        const boxes = boxesAtFrame(frame);
        for (const entry of boxes) {
            const inside = entry.box.left >= safe.left && entry.box.right <= safe.right &&
                entry.box.top >= safe.top && entry.box.bottom <= safe.bottom;
            if (!inside) {
                allInsideSafe = false;
                findings.push({
                    code: "LAYOUT_OUTSIDE_SAFE",
                    message: `Box "${entry.id}" leaves the safe area at frame ${frame}.`,
                    frame,
                    ids: [entry.id],
                    overlapPx: 0,
                });
            }
        }
        for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
                const gap = minGap(boxes[i].box, boxes[j].box);
                smallestGap = Math.min(smallestGap, gap);
                if (gap >= 0)
                    continue;
                worstOverlap = Math.max(worstOverlap, -gap);
                if (declared.has(pairKey(boxes[i].id, boxes[j].id)))
                    continue;
                findings.push({
                    code: "LAYOUT_UNDECLARED_OVERLAP",
                    message: `Boxes "${boxes[i].id}" and "${boxes[j].id}" overlap by ${(-gap).toFixed(1)} px at frame ${frame} and the scene does not declare it.`,
                    frame,
                    ids: [boxes[i].id, boxes[j].id],
                    overlapPx: -gap,
                });
            }
        }
    }
    return {
        findings,
        worstOverlapPercent: (worstOverlap / SAFE.width) * 100,
        smallestGapPx: Number.isFinite(smallestGap) ? smallestGap : 0,
        allInsideSafe,
        framesSampled: frames.length,
    };
}
export default { SAFE, slotBbox, componentBbox, minGap, insideSafe, textGapFromFace, textBoxesGapOk, overlapGuard, layoutOverlapGuard, episodeLayoutGuard };
/** Captions live only in this band of the 1080x1920 canvas. */
export const CAPTION_BAND = { top: 0.62, bottom: 0.78 };
/** Non-caption boxes must stay at least this far above the caption band. */
export const CAPTION_CLEARANCE_PX = 24;
/** A declared overlap may cover at most this fraction of the smaller box. */
export const DECLARED_OVERLAP_MAX_FRACTION = 0.08;
/** Non-caption content must span at least this fraction of the safe height. */
export const CONTENT_MIN_SAFE_HEIGHT_FRACTION = 0.7;
/** Empty bands above and below content may differ by at most this fraction of safe height. */
export const CONTENT_BAND_BALANCE_TOLERANCE = 0.15;
function area(box) {
    return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}
function intersection(a, b) {
    const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return { width, height, area: width > 0 && height > 0 ? width * height : 0 };
}
/**
 * Episode layout guard: checks the safe area, declared-overlap area limits,
 * face occlusion, content height/balance and the caption band.
 */
export function episodeLayoutGuard(boxesAtFrame, frameIndices, options = {}) {
    const declared = new Set((options.declaredOverlaps ?? []).map(([a, b]) => pairKey(a, b)));
    const safe = options.safe ?? SAFE;
    const canvasHeight = options.canvasHeight ?? 1920;
    const band = options.captionBand ?? CAPTION_BAND;
    const bandTop = canvasHeight * band.top;
    const bandBottom = canvasHeight * band.bottom;
    // Content lives between the safe top and the caption band (minus clearance).
    const contentBottomLimit = bandTop - CAPTION_CLEARANCE_PX;
    const safeHeight = contentBottomLimit - safe.top;
    const frames = frameIndices.length > 0 ? frameIndices : [0];
    const findings = [];
    let worstSmaller = 0;
    let smallestGap = Number.POSITIVE_INFINITY;
    let allInsideSafe = true;
    let worstContentPercent = 0;
    let worstImbalancePx = 0;
    let topBandPx = 0;
    let bottomBandPx = 0;
    for (const frame of frames) {
        const boxes = boxesAtFrame(frame);
        for (const entry of boxes) {
            const inside = entry.box.left >= safe.left && entry.box.right <= safe.right &&
                entry.box.top >= safe.top && entry.box.bottom <= safe.bottom;
            if (!inside) {
                allInsideSafe = false;
                findings.push({
                    code: "LAYOUT_OUTSIDE_SAFE",
                    message: `Box "${entry.id}" leaves the safe area at frame ${frame}.`,
                    frame,
                    ids: [entry.id],
                    overlapPx: 0,
                });
            }
            if (!entry.caption && entry.layer !== "bg") {
                const intrudes = entry.box.bottom > contentBottomLimit && entry.box.top < bandBottom + CAPTION_CLEARANCE_PX;
                if (intrudes) {
                    findings.push({
                        code: "LAYOUT_CAPTION_COLLISION",
                        message: `Box "${entry.id}" (${Math.round(entry.box.top)}-${Math.round(entry.box.bottom)}px) is closer than ${CAPTION_CLEARANCE_PX}px to the caption band (${Math.round(bandTop)}-${Math.round(bandBottom)}px) at frame ${frame}.`,
                        frame,
                        ids: [entry.id],
                        overlapPx: Math.max(0, entry.box.bottom - contentBottomLimit),
                    });
                }
            }
            if (entry.caption && (entry.box.top < bandTop - 1 || entry.box.bottom > bandBottom + 1)) {
                findings.push({
                    code: "LAYOUT_CAPTION_OUTSIDE_BAND",
                    message: `Caption "${entry.id}" spans ${entry.box.top}-${entry.box.bottom}px; captions must stay inside ${Math.round(bandTop)}-${Math.round(bandBottom)}px.`,
                    frame,
                    ids: [entry.id],
                    overlapPx: 0,
                });
            }
        }
        for (const cap of boxes.filter((entry) => entry.caption)) {
            for (const other of boxes.filter((entry) => entry.face)) {
                if (intersection(cap.box, other.box).area > 0) {
                    findings.push({
                        code: "LAYOUT_CAPTION_COVERS_CHARACTER",
                        message: `Caption "${cap.id}" overlaps character "${other.id}" at frame ${frame}.`,
                        frame,
                        ids: [cap.id, other.id],
                        overlapPx: Math.min(intersection(cap.box, other.box).width, intersection(cap.box, other.box).height),
                    });
                }
            }
        }
        const content = boxes.filter((entry) => entry.caption !== true);
        if (content.length > 0) {
            const top = Math.min(...content.map((entry) => entry.box.top));
            const bottom = Math.max(...content.map((entry) => entry.box.bottom));
            const span = Math.max(0, bottom - top);
            const percent = (span / safeHeight) * 100;
            worstContentPercent = Math.max(worstContentPercent, percent);
            const topSpace = top - safe.top;
            const bottomSpace = contentBottomLimit - bottom;
            topBandPx = topSpace;
            bottomBandPx = bottomSpace;
            const imbalance = Math.abs(topSpace - bottomSpace);
            worstImbalancePx = Math.max(worstImbalancePx, imbalance);
            if (percent < CONTENT_MIN_SAFE_HEIGHT_FRACTION * 100) {
                findings.push({
                    code: "LAYOUT_UNDERUSED",
                    message: `Content covers ${percent.toFixed(1)}% of the safe height (need ${(CONTENT_MIN_SAFE_HEIGHT_FRACTION * 100).toFixed(0)}%) at frame ${frame}.`,
                    frame,
                    ids: content.map((entry) => entry.id),
                    overlapPx: 0,
                });
            }
            else if (imbalance > CONTENT_BAND_BALANCE_TOLERANCE * safeHeight) {
                findings.push({
                    code: "LAYOUT_UNDERUSED",
                    message: `Empty bands are unbalanced at frame ${frame}: ${topSpace.toFixed(0)}px above vs ${bottomSpace.toFixed(0)}px below (limit ${Math.round(CONTENT_BAND_BALANCE_TOLERANCE * safeHeight)}px).`,
                    frame,
                    ids: content.map((entry) => entry.id),
                    overlapPx: 0,
                });
            }
        }
        for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
                if (boxes[i].caption || boxes[j].caption)
                    continue;
                const gap = minGap(boxes[i].box, boxes[j].box);
                smallestGap = Math.min(smallestGap, gap);
                const hit = intersection(boxes[i].box, boxes[j].box);
                if (hit.area > 0) {
                    const smaller = Math.min(area(boxes[i].box), area(boxes[j].box)) || 1;
                    const ratio = hit.area / smaller;
                    worstSmaller = Math.max(worstSmaller, ratio);
                    const declaredPair = declared.has(pairKey(boxes[i].id, boxes[j].id));
                    if (declaredPair) {
                        if (ratio > DECLARED_OVERLAP_MAX_FRACTION) {
                            findings.push({
                                code: "LAYOUT_OVERLAP_TOO_LARGE",
                                message: `Declared overlap "${boxes[i].id}"+"${boxes[j].id}" covers ${(ratio * 100).toFixed(1)}% of the smaller box (max ${(DECLARED_OVERLAP_MAX_FRACTION * 100).toFixed(0)}%).`,
                                frame,
                                ids: [boxes[i].id, boxes[j].id],
                                overlapPx: Math.min(hit.width, hit.height),
                            });
                        }
                    }
                    else {
                        findings.push({
                            code: "LAYOUT_UNDECLARED_OVERLAP",
                            message: `Boxes "${boxes[i].id}" and "${boxes[j].id}" overlap by ${(-gap).toFixed(1)} px at frame ${frame} and the scene does not declare it.`,
                            frame,
                            ids: [boxes[i].id, boxes[j].id],
                            overlapPx: -gap,
                        });
                    }
                    const iFace = boxes[i].face ? boxes[i].faceBox ?? boxes[i].box : null;
                    const jFace = boxes[j].face ? boxes[j].faceBox ?? boxes[j].box : null;
                    const iOccluded = iFace ? intersection(iFace, boxes[j].box).area > 0 : false;
                    const jOccluded = jFace ? intersection(jFace, boxes[i].box).area > 0 : false;
                    if (iOccluded || jOccluded) {
                        const occluder = iOccluded ? boxes[j] : boxes[i];
                        const owner = iOccluded ? boxes[i] : boxes[j];
                        findings.push({
                            code: "LAYOUT_FACE_OCCLUDED",
                            message: `The face region of "${owner.id}" is occluded by "${occluder.id}" at frame ${frame}.`,
                            frame,
                            ids: [boxes[i].id, boxes[j].id],
                            overlapPx: Math.min(hit.width, hit.height),
                        });
                    }
                }
            }
        }
    }
    return {
        findings,
        worstOverlapPercent: worstSmaller * 100,
        smallestGapPx: Number.isFinite(smallestGap) ? smallestGap : 0,
        allInsideSafe,
        framesSampled: frames.length,
        contentHeightPercent: worstContentPercent,
        topBandPx,
        bottomBandPx,
        worstOverlapOfSmallerBoxPercent: worstSmaller * 100,
    };
}
//# sourceMappingURL=layoutEngine.js.map