/**
 * Review pack: real stills cut from the Episode D fixture MP4 with ffmpeg.
 * Never writes placeholder images: if the video or ffmpeg is missing it exits 1.
 * Usage: npx tsx scripts/review-pack.ts
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isValidStill, reviewHtml } from "./reviewPackLib.js";

const root = process.cwd();
const video = path.join(root, "videos", "episode-d-fixture", "final-episode-d.mp4");
const dir = path.join(root, "videos", "episode-d-fixture", "review");
const SECONDS = [1, 4, 8, 12, 16, 20, 24, 28, 32, 36];
const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";

if (!existsSync(video)) {
  console.error(`SKIPPED: ${video} not found. Run "npm run episode-d" first.`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
let bad = 0;
for (const s of SECONDS) {
  const file = path.join(dir, `still-${String(s).padStart(2, "0")}s.png`);
  const run = spawnSync(ffmpeg, ["-y", "-v", "error", "-ss", String(s), "-i", video, "-frames:v", "1", file], { encoding: "utf8" });
  if (run.status !== 0 || !existsSync(file) || !isValidStill(readFileSync(file))) {
    console.error(`BAD still at ${s}s: ${run.stderr?.trim() ?? "invalid PNG"}`);
    rmSync(file, { force: true });
    bad++;
  } else console.log(`ok ${s}s`);
}
writeFileSync(path.join(dir, "index.html"), reviewHtml(SECONDS, "../final-episode-d.mp4"));
process.exit(bad ? 1 : 0);
