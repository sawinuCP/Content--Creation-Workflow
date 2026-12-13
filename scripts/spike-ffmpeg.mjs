#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(repo, "tests", "fixtures", "reference-short");
mkdirSync(outDir, { recursive: true });
const mp4 = path.join(outDir, "spike-10s.mp4");
const probeOut = path.join(outDir, "spike-10s.ffprobe.json");

const ffmpeg = process.env.FFMPEG_PATH ?? "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH ?? "ffprobe";

function run(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`${cmd} failed:\n${result.stderr || result.stdout}`);
  }
  return result;
}

run(ffmpeg, [
  "-y",
  "-f",
  "lavfi",
  "-i",
  "color=c=0x1a1a2e:s=1080x1920:d=10:r=30",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=440:duration=10",
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-shortest",
  mp4,
]);

const probe = run(ffprobe, [
  "-v",
  "error",
  "-print_format",
  "json",
  "-show_format",
  "-show_streams",
  mp4,
]);
writeFileSync(probeOut, probe.stdout);
const info = JSON.parse(probe.stdout);
const video = info.streams.find((s) => s.codec_type === "video");
const audio = info.streams.find((s) => s.codec_type === "audio");
const checks = {
  width: video?.width === 1080,
  height: video?.height === 1920,
  fps: String(video?.r_frame_rate).startsWith("30"),
  vcodec: video?.codec_name === "h264",
  acodec: audio?.codec_name === "aac",
};
console.log(JSON.stringify({ mp4, probeOut, checks }, null, 2));
if (Object.values(checks).some((ok) => !ok)) {
  process.exitCode = 1;
}
