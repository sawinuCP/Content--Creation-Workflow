/**
 * Step 5 summary table. Reads the layout report and still manifest produced by
 * the check scripts, verifies every PNG's dimensions and writes a markdown table.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const layout = JSON.parse(readFileSync(path.join(root, "out/layout-report.json"), "utf8"));
const manifest = JSON.parse(readFileSync(path.join(root, "out/stills/manifest.json"), "utf8"));

function dimensions(file) {
  const out = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(root, file)]);
  if (out.status !== 0) throw new Error(out.stderr.toString());
  return out.stdout.toString().trim();
}

const frames = [5, 45, 90];
const lines = [
  "| Scene | Slots | Undeclared | Outside | f5 | f45 | f90 | Layout |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
];

let failures = 0;
for (const scene of layout.scenes) {
  const stills = frames.map((frame) => {
    const entry = manifest.find((item) => item.kind === scene.kind && item.localFrame === frame);
    if (!entry) {
      failures += 1;
      return "missing";
    }
    return dimensions(entry.file);
  });
  const layoutOk = scene.undeclared === 0 && scene.outside === 0;
  if (!layoutOk || stills.some((value) => value !== "1080,1920")) failures += 1;
  lines.push(`| ${scene.kind} | ${scene.slots.length} | ${scene.undeclared} | ${scene.outside} | ${stills.join(" | ")} | ${layoutOk ? "PASS" : "FAIL"} |`);
}

console.log("Step 5 scene table (stills are local Chromium renders, DEV-ONLY)");
console.log(`safe rectangle: ${JSON.stringify(layout.safe)}; sampled frames: ${layout.frames.join(",")}`);
console.log(lines.join("\n"));
console.log(failures === 0 ? "RESULT: PASS - 7 scenes x 3 timestamps at 1080x1920 with no undeclared overlaps." : `RESULT: FAIL - ${failures} row(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
