/** Extract a reviewable portrait thumbnail from the finished MP4. */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const hash = (file: string): string => createHash("sha256").update(readFileSync(file)).digest("hex");
const run = (program: string, args: string[]): string => {
  const result = spawnSync(program, args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${program} failed: ${result.stderr?.trim() || result.error?.message || result.status}`);
  return result.stdout.trim();
};

export interface ThumbnailRecord { videoSha256: string; thumbnailSha256: string; frameSec: number; width: number; height: number }

export function currentThumbnail(video: string, thumbnail: string): boolean {
  const recordPath = path.join(path.dirname(thumbnail), "thumbnail.json");
  if (!existsSync(video) || !existsSync(thumbnail) || !existsSync(recordPath)) return false;
  try {
    const record = JSON.parse(readFileSync(recordPath, "utf8")) as ThumbnailRecord;
    return record.videoSha256 === hash(video) && record.thumbnailSha256 === hash(thumbnail) && record.width === 1080 && record.height === 1920;
  } catch { return false; }
}

export function writeThumbnail(video: string, frameSec: number, ffmpeg = "ffmpeg", ffprobe = "ffprobe"): string {
  if (!existsSync(video)) throw new Error(`Missing video: ${video}`);
  const info = run(ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", video]);
  const parsed = JSON.parse(info) as { streams?: Array<{ width: number; height: number }>; format?: { duration: string } };
  const width = parsed.streams?.[0]?.width;
  const height = parsed.streams?.[0]?.height;
  const duration = Number(parsed.format?.duration);
  if (width !== 1080 || height !== 1920) throw new Error("Thumbnail source must be a 1080×1920 Episode D MP4");
  if (!Number.isFinite(frameSec) || frameSec < 0 || frameSec >= duration - 0.1) throw new Error(`Thumbnail time must be within 0–${duration.toFixed(1)} s`);
  const thumbnail = path.join(path.dirname(video), "thumbnail.png");
  const temp = path.join(path.dirname(video), "thumbnail.tmp.png");
  try {
    run(ffmpeg, ["-y", "-v", "error", "-ss", String(frameSec), "-i", video, "-frames:v", "1", "-update", "1", temp]);
    if (!existsSync(temp)) throw new Error("FFmpeg produced no thumbnail");
    renameSync(temp, thumbnail);
    const record: ThumbnailRecord = { videoSha256: hash(video), thumbnailSha256: hash(thumbnail), frameSec, width, height };
    writeFileSync(path.join(path.dirname(video), "thumbnail.json"), `${JSON.stringify(record, null, 2)}\n`);
    return thumbnail;
  } finally { rmSync(temp, { force: true }); }
}

if (process.argv[1]?.endsWith("thumbnail.ts")) {
  const args = process.argv.slice(2);
  const arg = (name: string): string | undefined => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
  const video = arg("--video");
  if (!video) throw new Error("Usage: npx tsx scripts/thumbnail.ts --video <mp4> [--at <seconds>]");
  console.log(writeThumbnail(path.resolve(video), Number(arg("--at") ?? "2"), process.env.FFMPEG_PATH ?? "ffmpeg", process.env.FFPROBE_PATH ?? "ffprobe"));
}
