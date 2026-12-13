/**
 * Step 5 pixel + motion checks on the DEV-ONLY local stills.
 * Dimensions, non-blank mean colour, paper margins, deterministic re-render,
 * debug-label visibility and frame-to-frame motion.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const outDir = path.join(root, "out/stills");
const manifest = JSON.parse(readFileSync(path.join(outDir, "manifest.json"), "utf8"));

function run(bin, args) {
  const result = spawnSync(bin, args, { maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${bin} failed: ${result.stderr.toString()}`);
  return result.stdout;
}

function dimensions(file) {
  const json = JSON.parse(
    run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file]).toString(),
  );
  return json.streams[0];
}

function meanRgb(file, crop) {
  const filters = [crop, "scale=1:1:flags=area"].filter(Boolean).join(",");
  const raw = run("ffmpeg", ["-v", "error", "-i", file, "-vf", filters, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  return [raw[0], raw[1], raw[2]];
}

function meanAbsDiff(a, b, crop) {
  const chain = [
    "[0][1]blend=all_mode=difference",
    crop,
    "scale=32:32:flags=area",
    "format=rgb24",
  ].filter(Boolean).join(",");
  const raw = run("ffmpeg", [
    "-v", "error", "-i", a, "-i", b,
    "-filter_complex", chain,
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
  ]);
  let sum = 0;
  for (const value of raw) sum += value;
  return sum / raw.length;
}

function hash(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

const paper = [245, 241, 232];
const core = manifest.filter((entry) => {
  const file = entry.file.replace(/\\/g, "/");
  return !entry.scene.endsWith("-debug") && file !== "out/stills/determinism-repeat.png";
});
const failures = [];
const rows = [];

for (const entry of core) {
  const file = path.join(root, entry.file);
  const size = dimensions(file);
  const [r, g, b] = meanRgb(file);
  const brightness = (r + g + b) / 3;
  const [cr, cg, cb] = meanRgb(file, "crop=100:100:0:0");
  const cornerDelta = Math.max(Math.abs(cr - paper[0]), Math.abs(cg - paper[1]), Math.abs(cb - paper[2]));
  const ok = size.width === 1080 && size.height === 1920 && brightness > 140 && cornerDelta <= 3;
  if (!ok) failures.push(`${entry.scene} f${entry.localFrame}: size=${size.width}x${size.height} mean=${brightness.toFixed(1)} cornerDelta=${cornerDelta}`);
  rows.push([`${entry.scene} f${entry.localFrame}`.padEnd(22), `${size.width}x${size.height}`, `mean=${brightness.toFixed(1)}`, `paperDelta=${cornerDelta}`, ok ? "PASS" : "FAIL"].join("  "));
}

const normal = path.join(root, "out/stills/hook-f5.png");
const repeat = path.join(root, "out/stills/determinism-repeat.png");
const debug = path.join(root, "out/stills/debug-label.png");
const deterministic = hash(normal) === hash(repeat);
const debugDiff = meanAbsDiff(normal, debug, "crop=320:120:0:0");
if (!deterministic) failures.push("re-rendering hook frame 5 was not byte-identical");
if (debugDiff < 1) failures.push(`debug label did not change pixels (mean abs diff ${debugDiff.toFixed(3)})`);
rows.push(`determinism            ${deterministic ? "PASS" : "FAIL"} (sha256 match)`);
rows.push(`debug-label            ${debugDiff >= 1 ? "PASS" : "FAIL"} (mean abs diff ${debugDiff.toFixed(2)} in top-left 320x120)`);

const byScene = new Map();
for (const entry of core) {
  if (!byScene.has(entry.scene)) byScene.set(entry.scene, new Map());
  byScene.get(entry.scene).set(entry.localFrame, path.join(root, entry.file));
}

for (const [scene, frames] of byScene) {
  const entrance = meanAbsDiff(frames.get(5), frames.get(45));
  const settle = meanAbsDiff(frames.get(45), frames.get(90));
  const moving = entrance >= 0.5;
  if (!moving) failures.push(`${scene}: no measurable motion between frame 5 and 45 (${entrance.toFixed(3)})`);
  rows.push(`motion ${scene}`.padEnd(22) + `f5->f45=${entrance.toFixed(2)}  f45->f90=${settle.toFixed(2)}  ${moving ? "PASS" : "FAIL"}`);
}

console.log("Step 5 pixel and motion checks (local Chromium stills, DEV-ONLY)");
console.log(`stills=${core.length} manifest=${manifest.length} canvas=1080x1920`);
console.log(rows.join("\n"));
console.log(failures.length === 0
  ? "RESULT: PASS - all stills are 1080x1920, non-blank, paper-margined, deterministic, debug-gated and animated."
  : `RESULT: FAIL - ${failures.length} check(s) failed:\n${failures.join("\n")}`);
process.exit(failures.length === 0 ? 0 : 1);
