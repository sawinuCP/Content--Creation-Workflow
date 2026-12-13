/**
 * Step 5 layout check. Validates every Episode D layout against the safe
 * rectangle, the declared-overlap area limit, face occlusion, the caption band
 * and content height/balance. It also proves the old artifact scene fails the
 * new rules.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { episodeLayoutGuard, type EpisodeLayoutBox } from "../packages/layout-engine/src/layoutEngine.js";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  EPISODE_LAYOUT_IDS,
  captionBox,
  episodeSlotBoxes,
  faceRegion,
} from "../packages/composition-templates/src/kit/episodeLayout.js";
import { DECLARED_OVERLAPS, SCENE_SLOTS, slotBoxes } from "../packages/composition-templates/src/kit/slots.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";

const root = process.cwd();
const theme = JSON.parse(readFileSync(path.join(root, "config/themes/paper-office.json"), "utf8")) as KitTheme;
const safe = {
  left: theme.safeZones.leftPx,
  right: CANVAS_WIDTH - theme.safeZones.rightPx,
  top: theme.safeZones.topPx,
  bottom: CANVAS_HEIGHT - theme.safeZones.bottomPx,
};
const frames = [0, 15, 30, 45, 60, 90, 119];

let failures = 0;
const rows: string[] = [];
const report: Array<Record<string, unknown>> = [];

function boxesForLayout(layoutId: (typeof EPISODE_LAYOUT_IDS)[number]): EpisodeLayoutBox[] {
  const boxes = episodeSlotBoxes(layoutId, theme.safeZones);
  return [
    ...boxes.map((box) => ({
      id: box.id,
      box,
      face: box.id === "character",
      caption: false,
    })),
    { id: "caption", box: captionBox(), caption: true },
  ];
}

for (const layoutId of EPISODE_LAYOUT_IDS) {
  const boxes = boxesForLayout(layoutId);
  const withFaceRegion = boxes.map((entry) =>
    entry.face ? { ...entry, faceBox: faceRegion(entry.box) } : entry,
  );
  const result = episodeLayoutGuard(() => withFaceRegion, frames, {
    declaredOverlaps: [],
    safe,
    canvasHeight: CANVAS_HEIGHT,
  });
  const bad = result.findings;
  if (bad.length > 0) failures += 1;
  rows.push(
    [
      layoutId.padEnd(16),
      `slots=${withFaceRegion.length - 1}`,
      `content=${result.contentHeightPercent.toFixed(1)}%`,
      `bands=${result.topBandPx.toFixed(0)}/${result.bottomBandPx.toFixed(0)}`,
      `worstOverlap=${result.worstOverlapOfSmallerBoxPercent.toFixed(2)}%`,
      `findings=${bad.length}`,
      bad.length === 0 ? "PASS" : "FAIL",
    ].join("  "),
  );
  report.push({
    layout: layoutId,
    contentHeightPercent: result.contentHeightPercent,
    topBandPx: result.topBandPx,
    bottomBandPx: result.bottomBandPx,
    worstOverlapOfSmallerBoxPercent: result.worstOverlapOfSmallerBoxPercent,
    findings: bad.map((finding) => ({ code: finding.code, message: finding.message })),
    status: bad.length === 0 ? "PASS" : "FAIL",
  });
  for (const finding of bad) rows.push(`  ${finding.code}: ${finding.message}`);
}

// The old artifact scene is the regression case: it declared a character/prop
// overlap and is expected to fail the new face and overlap-area rules.
const artifactBoxes = slotBoxes("artifact", theme.safeZones, { width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
const artifactGuard: EpisodeLayoutBox[] = artifactBoxes.map((box) => ({
  id: box.id,
  box,
  face: box.id === "character",
  caption: box.id === "caption",
}));
const artifactResult = episodeLayoutGuard(() => artifactGuard, [0], {
  declaredOverlaps: DECLARED_OVERLAPS.artifact ?? [],
  safe,
  canvasHeight: CANVAS_HEIGHT,
});
const artifactCodes = new Set(artifactResult.findings.map((finding) => finding.code));
const artifactPass =
  artifactCodes.has("LAYOUT_FACE_OCCLUDED") && artifactCodes.has("LAYOUT_OVERLAP_TOO_LARGE");
if (!artifactPass) failures += 1;
rows.push(
  `old-artifact      expected FACE_OCCLUDED+OVERLAP_TOO_LARGE  got=${[...artifactCodes].join(",") || "none"}  ${artifactPass ? "PASS" : "FAIL"}`,
);
for (const finding of artifactResult.findings) rows.push(`  ${finding.code}: ${finding.message}`);

console.log("Step 5 episode layout guard (paper-office)");
console.log(`safe=${JSON.stringify(safe)}`);
console.log(`canvas=${CANVAS_WIDTH}x${CANVAS_HEIGHT} captionBand=${CANVAS_HEIGHT * 0.62}-${CANVAS_HEIGHT * 0.78}`);
console.log(`frames=${frames.join(",")}`);
console.log(rows.join("\n"));
console.log(
  failures === 0
    ? "RESULT: PASS - every episode layout meets the safe/face/overlap/caption/content rules and the old artifact scene fails them."
    : `RESULT: FAIL - ${failures} layout check(s) failed.`,
);
writeFileSync(
  path.join(root, "out/layout-report.json"),
  JSON.stringify({ safe, captionBand: { top: CANVAS_HEIGHT * 0.62, bottom: CANVAS_HEIGHT * 0.78 }, frames, scenes: report, artifact: { codes: [...artifactCodes], findings: artifactResult.findings } }, null, 2),
);
process.exit(failures === 0 ? 0 : 1);
