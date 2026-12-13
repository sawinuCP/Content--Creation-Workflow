/**
 * Step 5 layout check. Validates every declarative scene layout against the
 * safe rectangle and the declared-overlap table over a full scene timeline.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";import { layoutOverlapGuard, type LayoutFinding } from "../packages/layout-engine/src/layoutEngine.js";
import { DECLARED_OVERLAPS, SCENE_KINDS, SCENE_SLOTS, slotBoxes } from "../packages/composition-templates/src/kit/slots.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";

const root = process.cwd();
const theme = JSON.parse(readFileSync(path.join(root, "config/themes/paper-office.json"), "utf8")) as KitTheme;
const frames = [0, 15, 30, 45, 60, 90, 119];

let failures = 0;
const rows: string[] = [];
const report: Array<Record<string, unknown>> = [];
for (const kind of SCENE_KINDS) {
  const result = layoutOverlapGuard(
    () => slotBoxes(kind, theme.safeZones).map((box) => ({ id: box.id, box })),
    frames,
    { declaredOverlaps: DECLARED_OVERLAPS[kind] ?? [], safe: {
      left: theme.safeZones.leftPx,
      right: 1080 - theme.safeZones.rightPx,
      top: theme.safeZones.topPx,
      bottom: 1920 - theme.safeZones.bottomPx,
    } },
  );
  const undeclared = result.findings.filter((finding) => finding.code === "LAYOUT_UNDECLARED_OVERLAP");
  const outside = result.findings.filter((finding) => finding.code === "LAYOUT_OUTSIDE_SAFE");
  if (undeclared.length > 0 || outside.length > 0) failures += 1;
  rows.push(
    [
      kind.padEnd(12),
      String(Object.keys(SCENE_SLOTS[kind]).length).padStart(2),
      `frames=${result.framesSampled}`,
      `undeclared=${undeclared.length}`,
      `outside=${outside.length}`,
      `worstOverlap=${result.worstOverlapPercent.toFixed(2)}%`,
      `minGap=${result.smallestGapPx.toFixed(1)}px`,
      undeclared.length === 0 && outside.length === 0 ? "PASS" : "FAIL",
    ].join("  "),
  );
  report.push({
    kind,
    slots: Object.keys(SCENE_SLOTS[kind]),
    frames: result.framesSampled,
    undeclared: undeclared.length,
    outside: outside.length,
    worstOverlapPercent: result.worstOverlapPercent,
    smallestGapPx: result.smallestGapPx,
    status: undeclared.length === 0 && outside.length === 0 ? "PASS" : "FAIL",
  });
  for (const finding of result.findings as LayoutFinding[]) {
    rows.push(`  ${finding.code}: ${finding.message}`);
  }
}

console.log("Step 5 layout guard (paper-office)");
console.log(`safe=${JSON.stringify({ left: theme.safeZones.leftPx, right: 1080 - theme.safeZones.rightPx, top: theme.safeZones.topPx, bottom: 1920 - theme.safeZones.bottomPx })}`);
console.log(`frames=${frames.join(",")}`);
console.log(rows.join("\n"));
console.log(failures === 0 ? "RESULT: PASS - every slot is inside the safe area and no undeclared overlap exists." : `RESULT: FAIL - ${failures} scene layout(s) have findings.`);
writeFileSync(path.join(root, "out/layout-report.json"), JSON.stringify({ safe: { left: theme.safeZones.leftPx, right: 1080 - theme.safeZones.rightPx, top: theme.safeZones.topPx, bottom: 1920 - theme.safeZones.bottomPx }, frames, scenes: report }, null, 2));
process.exit(failures === 0 ? 0 : 1);
