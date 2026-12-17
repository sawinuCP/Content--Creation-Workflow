/**
 * Usage: npm run motion-check -- out/final-episode-d.mp4   (or: npm run motion-check:last)
 * Samples the video at 6 fps (108x192 gray) with ffmpeg and fails if the picture is
 * essentially unchanged for more than 3 seconds (1.5 s in the first 3 s).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { analyzeActivity } from "./motionPixels.js";

const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!file || !existsSync(file)) {
  console.error("Usage: npm run motion-check -- <video.mp4>");
  process.exit(2);
}
const W = 108;
const H = 192;
const FPS = 6;
const ff = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `fps=${FPS},scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 30 });
if (ff.status !== 0) {
  console.error("ffmpeg failed:", String(ff.stderr).slice(0, 500));
  process.exit(2);
}
const buf = ff.stdout as Buffer;
const size = W * H;
const frames: Uint8Array[] = [];
for (let o = 0; o + size <= buf.length; o += size) frames.push(new Uint8Array(buf.subarray(o, o + size)));
const result = analyzeActivity(frames, { width: W, height: H, sampleFps: FPS });
const limitFor = (startSec: number) => (startSec < 3 ? 1.5 : 3);
const bad = result.stillRuns.filter((run) => run.seconds > limitFor(run.startSec));
console.log(`video ${file}: ${frames.length} samples, ${(frames.length / FPS).toFixed(1)} s`);
console.log(`longest unchanged stretch: ${result.longestStillSec.toFixed(1)} s (starts at ${result.longestStillStartSec.toFixed(1)} s)`);
for (const run of bad) console.log(`  STILL ${run.startSec.toFixed(1)}s -> ${(run.startSec + run.seconds).toFixed(1)}s (${run.seconds.toFixed(1)} s)`);
console.log(bad.length === 0 ? "RESULT: PASS (picture keeps changing)" : "RESULT: FAIL (too long without visible change)");
process.exit(bad.length === 0 ? 0 : 1);
