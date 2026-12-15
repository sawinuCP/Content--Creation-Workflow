/**
 * Step 7 artifact probe: both final renders, their codecs/size/duration and the
 * contact sheet + motion strip for each theme.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
const expected = JSON.parse(
  readFileSync(path.join(root, "out/timing-episode-d-fixture.json"), "utf8"),
) as { durationSec: number };

const themes = [
  {
    name: "paper-office",
    video: "out/final-episode-d.mp4",
    sheet: "out/contact-sheet.png",
    strip: "out/motion-strip.png",
  },
  {
    name: "evidence-navy",
    video: "out/final-episode-d-evidence-navy.mp4",
    sheet: "out/contact-sheet-evidence-navy.png",
    strip: "out/motion-strip-evidence-navy.png",
  },
];

let failures = 0;
for (const theme of themes) {
  const files = [theme.video, theme.sheet, theme.strip];
  for (const file of files) {
    const ok = existsSync(path.join(root, file)) && statSync(path.join(root, file)).size > 0;
    if (!ok) failures += 1;
    console.log(`${ok ? "PASS" : "FAIL"} ${file}${ok ? ` ${statSync(path.join(root, file)).size} bytes` : " missing"}`);
  }
  const probe = spawnSync(FFPROBE, [
    "-v", "error",
    "-show_entries", "format=duration:stream=codec_name,codec_type,width,height,r_frame_rate",
    "-of", "json", path.join(root, theme.video),
  ], { encoding: "utf8" });
  if (probe.status !== 0) {
    failures += 1;
    console.log(`FAIL probe ${theme.video}: ${probe.stderr}`);
    continue;
  }
  const json = JSON.parse(probe.stdout) as {
    format: { duration: string };
    streams: Array<{ codec_name: string; codec_type: string; width?: number; height?: number; r_frame_rate?: string }>;
  };
  const video = json.streams.find((stream) => stream.codec_type === "video");
  const audio = json.streams.find((stream) => stream.codec_type === "audio");
  const duration = Number(json.format.duration);
  const fps = video?.r_frame_rate ?? "";
  const checks = [
    video?.codec_name === "h264",
    audio?.codec_name === "aac",
    video?.width === 1080 && video?.height === 1920,
    fps === "30/1",
    Math.abs(duration - expected.durationSec) <= 0.1,
  ];
  if (checks.some((check) => !check)) failures += 1;
  console.log(
    `${checks.every(Boolean) ? "PASS" : "FAIL"} ${theme.name} video=${video?.codec_name} audio=${audio?.codec_name} ${video?.width}x${video?.height} ${fps} duration=${duration.toFixed(3)} expected=${expected.durationSec.toFixed(3)} delta=${Math.abs(duration - expected.durationSec).toFixed(4)}`,
  );
}

console.log(failures === 0 ? "RESULT: PASS" : `RESULT: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
