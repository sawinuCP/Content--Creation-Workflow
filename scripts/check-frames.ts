/**
 * Step 6 frame checks. Decodes frames from the final MP4 (not the source
 * stills) and reports a scene x time x check table:
 *
 *   - non-blank frames and paper margins
 *   - caption presence and real contrast in the 55-75% band
 *   - no debug label in the top-left corner
 *   - face region never occluded by another slot
 *   - real font metrics measured in Chromium
 *   - no long static run and non-zero motion
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ensureBrowser, openBrowser } from "@remotion/renderer";
import type { EpisodeSpec, ResolvedScene } from "../packages/composition-templates/src/kit/episode.js";
import { faceRegion, type EpisodeBox } from "../packages/composition-templates/src/kit/episodeLayout.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";

const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
const CHECK_WIDTH = 270;
const CHECK_HEIGHT = 480;
const MOTION_FPS = 10;
const MOTION_STATIC_LIMIT = 45; // samples, i.e. 4.5 s

interface Args {
  video: string;
  spec: string;
}

function parseArgs(): Args {
  const args = process.argv.slice(2);
  const get = (name: string): string | undefined => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const video = get("--video");
  const spec = get("--spec");
  if (!video || !spec) throw new Error("Usage: tsx scripts/check-frames.ts --video <mp4> --spec <episode-spec.json>");
  return { video, spec };
}

function runBinary(cmd: string, args: string[]): Buffer {
  const result = spawnSync(cmd, args, { maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${cmd} failed: ${result.stderr?.toString() ?? ""}`);
  return result.stdout;
}

function runText(cmd: string, args: string[]): string {
  const result = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`${cmd} failed: ${result.stderr ?? ""}`);
  return result.stdout;
}

interface Probe {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  videoCodec: string;
  audioCodec: string | null;
}

function probe(video: string): Probe {
  const raw = runText(FFPROBE, [
    "-v", "error",
    "-show_entries", "format=duration:stream=codec_name,codec_type,width,height,r_frame_rate",
    "-of", "json", video,
  ]);
  const json = JSON.parse(raw) as {
    format: { duration: string };
    streams: Array<{ codec_name: string; codec_type: string; width?: number; height?: number; r_frame_rate?: string }>;
  };
  const videoStream = json.streams.find((stream) => stream.codec_type === "video");
  const audioStream = json.streams.find((stream) => stream.codec_type === "audio");
  if (!videoStream) throw new Error("No video stream");
  const [num, den] = (videoStream.r_frame_rate ?? "30/1").split("/").map(Number);
  return {
    width: videoStream.width ?? 0,
    height: videoStream.height ?? 0,
    fps: num / (den || 1),
    durationSec: Number(json.format.duration),
    videoCodec: videoStream.codec_name,
    audioCodec: audioStream?.codec_name ?? null,
  };
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function pixels(raw: Buffer, width: number, height: number): Rgb[] {
  const out: Rgb[] = [];
  for (let i = 0; i + 2 < raw.length; i += 3) out.push({ r: raw[i], g: raw[i + 1], b: raw[i + 2] });
  if (out.length !== width * height) throw new Error(`Expected ${width * height} pixels, got ${out.length}`);
  return out;
}

function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relLum(pixel: Rgb): number {
  return 0.2126 * channel(pixel.r) + 0.7152 * channel(pixel.g) + 0.0722 * channel(pixel.b);
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function meanColor(list: Rgb[]): Rgb {
  const sum = list.reduce((acc, pixel) => ({ r: acc.r + pixel.r, g: acc.g + pixel.g, b: acc.b + pixel.b }), { r: 0, g: 0, b: 0 });
  return { r: sum.r / list.length, g: sum.g / list.length, b: sum.b / list.length };
}

function stddev(lums: number[]): number {
  const mean = lums.reduce((a, b) => a + b, 0) / lums.length;
  return Math.sqrt(lums.reduce((acc, value) => acc + (value - mean) ** 2, 0) / lums.length);
}

function sampleFrame(video: string, timeSec: number): Rgb[] {
  const raw = runBinary(FFMPEG, [
    "-v", "error",
    "-ss", timeSec.toFixed(3),
    "-i", video,
    "-frames:v", "1",
    "-vf", `scale=${CHECK_WIDTH}:${CHECK_HEIGHT}:flags=area`,
    "-f", "rawvideo",
    "-pix_fmt", "rgb24",
    "pipe:1",
  ]);
  return pixels(raw, CHECK_WIDTH, CHECK_HEIGHT);
}

interface FrameChecks {
  nonBlank: boolean;
  margins: boolean;
  captionPresent: boolean;
  captionContrast: number;
  captionContrastOk: boolean;
  debugLabelClear: boolean;
  faceClear: boolean;
}

function frameChecks(frame: Rgb[], scene: ResolvedScene, theme: KitTheme): FrameChecks {
  const paper = hexToRgb(theme.palette.paper);
  const highlight = hexToRgb(theme.palette.highlight);
  const lums = frame.map(relLum);
  const nonBlank = stddev(lums) > 0.015;

  const border: Rgb[] = [];
  const topRows = Math.max(2, Math.round(CHECK_HEIGHT * 0.02));
  const leftCols = Math.max(2, Math.round(CHECK_WIDTH * 0.02));
  for (let y = 0; y < topRows; y += 1) for (let x = 0; x < CHECK_WIDTH; x += 1) border.push(frame[y * CHECK_WIDTH + x]);
  for (let y = 0; y < CHECK_HEIGHT; y += 1) for (let x = 0; x < leftCols; x += 1) border.push(frame[y * CHECK_WIDTH + x]);
  const margins = distance(meanColor(border), paper) < 12;

  const bandTop = Math.floor(CHECK_HEIGHT * 0.55);
  const bandBottom = Math.floor(CHECK_HEIGHT * 0.75);
  const band: Rgb[] = [];
  for (let y = bandTop; y < bandBottom; y += 1) {
    for (let x = 0; x < CHECK_WIDTH; x += 1) band.push(frame[y * CHECK_WIDTH + x]);
  }
  const bandHighlight = band.filter((pixel) => distance(pixel, highlight) < 40).length / band.length;
  const bandInk = band.filter((pixel) => relLum(pixel) < 0.2).length / band.length;
  const captionPresent = bandHighlight > 0.05 && bandInk > 0.005;
  const bandLums = band.map(relLum).sort((a, b) => a - b);
  const low = bandLums[Math.floor(bandLums.length * 0.02)];
  const high = bandLums[Math.floor(bandLums.length * 0.98)];
  const captionContrast = (high + 0.05) / (low + 0.05);
  const captionContrastOk = captionContrast >= 4.5;

  const label: Rgb[] = [];
  for (let y = 0; y < Math.round(CHECK_HEIGHT * 0.05); y += 1) {
    for (let x = 0; x < Math.round(CHECK_WIDTH * 0.08); x += 1) label.push(frame[y * CHECK_WIDTH + x]);
  }
  const debugLabelClear = distance(meanColor(label), paper) < 40;

  const character = scene.components.find((component) => component.type === "Character");
  let faceClear = true;
  if (character) {
    const face = faceRegion(character.box);
    for (const component of scene.components) {
      if (component.type === "Character") continue;
      if (overlaps(face, component.box)) faceClear = false;
    }
    const caption = { left: 60, right: 950, top: Math.round(1920 * 0.55), bottom: Math.round(1920 * 0.75) };
    if (overlaps(face, caption)) faceClear = false;
  }

  return { nonBlank, margins, captionPresent, captionContrast, captionContrastOk, debugLabelClear, faceClear };
}

function overlaps(a: EpisodeBox, b: EpisodeBox): boolean {
  return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
}

interface FontMetrics {
  scene: string;
  width: number;
  height: number;
  fits: boolean;
}

async function measureCaptions(spec: EpisodeSpec, paper: string, ink: string): Promise<FontMetrics[]> {
  await ensureBrowser();
  const browser = await openBrowser("chrome", { logLevel: "error" });
  try {
    const page = await browser.newPage({
      context: () => undefined,
      logLevel: "error",
      indent: false,
      pageIndex: 0,
      onBrowserLog: null,
      onLog: () => undefined,
    });
    await page.goto({ url: "about:blank", timeout: 15000 });
    const results: FontMetrics[] = [];
    for (const scene of spec.scenes) {
      const words = scene.words.map((word) => word.word);
      const pages: string[][] = [];
      for (let index = 0; index < words.length; index += 7) pages.push(words.slice(index, index + 7));
      if (pages.length === 0) pages.push([scene.caption]);
      for (const text of pages) {
        const measured = (await page.evaluate(
          (args: { text: string; paper: string; ink: string }) => {
            const holder = document.createElement("div");
            holder.style.position = "absolute";
            holder.style.left = "-10000px";
            holder.style.top = "0";
            holder.style.width = "870px";
            holder.style.backgroundColor = args.paper;
            holder.style.color = args.ink;
            holder.style.fontFamily = 'Arial, "Liberation Sans", "Helvetica Neue", sans-serif';
            holder.style.fontSize = "44px";
            holder.style.fontWeight = "800";
            holder.style.lineHeight = "1.12";
            holder.style.padding = "12px 22px";
            holder.style.boxSizing = "border-box";
            holder.style.whiteSpace = "normal";
            holder.textContent = args.text;
            document.documentElement.appendChild(holder);
            const rect = holder.getBoundingClientRect();
            const out = { width: rect.width, height: rect.height };
            holder.remove();
            return out;
          },
          { text: text.join(" "), paper, ink },
        )) as { width: number; height: number };
        const fits = measured.width <= 890 && measured.height <= 384;
        results.push({ scene: scene.id, width: Math.round(measured.width), height: Math.round(measured.height), fits });
      }
    }
    return results;
  } finally {
    await browser.close({ silent: true });
  }
}

interface MotionReport {
  samples: number;
  maxStaticRun: number;
  movedFraction: number;
  pass: boolean;
}

function motion(video: string): MotionReport {
  const width = 108;
  const height = 192;
  const raw = runBinary(FFMPEG, [
    "-v", "error",
    "-i", video,
    "-vf", `fps=${MOTION_FPS},scale=${width}:${height}:flags=area`,
    "-f", "rawvideo",
    "-pix_fmt", "gray",
    "pipe:1",
  ]);
  const frameSize = width * height;
  const count = Math.floor(raw.length / frameSize);
  let maxStaticRun = 0;
  let run = 0;
  let moved = 0;
  for (let i = 1; i < count; i += 1) {
    let sum = 0;
    for (let p = 0; p < frameSize; p += 1) sum += Math.abs(raw[i * frameSize + p] - raw[(i - 1) * frameSize + p]);
    const diff = sum / frameSize;
    if (diff < 0.05) {
      run += 1;
      maxStaticRun = Math.max(maxStaticRun, run);
    } else {
      run = 0;
      moved += 1;
    }
  }
  const movedFraction = count > 1 ? moved / (count - 1) : 0;
  return { samples: count, maxStaticRun, movedFraction, pass: maxStaticRun <= MOTION_STATIC_LIMIT && movedFraction >= 0.05 };
}

async function main(): Promise<void> {
  const { video, spec: specPath } = parseArgs();
  const spec = JSON.parse(readFileSync(specPath, "utf8")) as EpisodeSpec;
  const theme = spec.theme;
  const info = probe(video);
  const fontMetrics = await measureCaptions(spec, theme.palette.paper, theme.palette.ink);
  const fontByScene = new Map<string, FontMetrics[]>();
  for (const metric of fontMetrics) {
    const list = fontByScene.get(metric.scene) ?? [];
    list.push(metric);
    fontByScene.set(metric.scene, list);
  }

  const rows: Array<Record<string, unknown>> = [];
  let failures = 0;
  console.log(`video=${video}`);
  console.log(`probe=${info.width}x${info.height} fps=${info.fps.toFixed(3)} duration=${info.durationSec.toFixed(3)} codecs=${info.videoCodec}${info.audioCodec ? `+${info.audioCodec}` : ""}`);
  console.log("check-frames table (decoded from the final MP4)");
  console.log(
    ["scene".padEnd(14), "t(s)".padStart(6), "blank", "margin", "caption", "contrast", "debug", "face", "font", "status"].join(" "),
  );

  for (const scene of spec.scenes) {
    for (const fraction of [0.1, 0.5, 0.9]) {
      const timeSec = Math.min(info.durationSec - 0.05, scene.startSec + (scene.endSec - scene.startSec) * fraction);
      const frame = sampleFrame(video, timeSec);
      const checks = frameChecks(frame, scene, theme);
      const fontOk = (fontByScene.get(scene.id) ?? []).every((metric) => metric.fits);
      const pass =
        checks.nonBlank && checks.margins && checks.captionPresent && checks.captionContrastOk &&
        checks.debugLabelClear && checks.faceClear && fontOk;
      if (!pass) failures += 1;
      const row = {
        scene: scene.id,
        timeSec: Number(timeSec.toFixed(3)),
        ...checks,
        captionContrast: Number(checks.captionContrast.toFixed(2)),
        fontOk,
        pass,
      };
      rows.push(row);
      console.log(
        [
          scene.id.padEnd(14),
          timeSec.toFixed(2).padStart(6),
          checks.nonBlank ? "  ok " : " FAIL",
          checks.margins ? "   ok " : " FAIL",
          checks.captionPresent ? "     ok " : "   FAIL",
          checks.captionContrast.toFixed(1).padStart(8),
          checks.debugLabelClear ? "   ok " : " FAIL",
          checks.faceClear ? "   ok " : " FAIL",
          fontOk ? "  ok " : "FAIL",
          pass ? "PASS" : "FAIL",
        ].join(" "),
      );
    }
  }

  const motionReport = motion(video);
  if (!motionReport.pass) failures += 1;
  console.log(
    `motion: samples=${motionReport.samples} maxStaticRun=${motionReport.maxStaticRun} (limit ${MOTION_STATIC_LIMIT}) moved=${(motionReport.movedFraction * 100).toFixed(1)}% ${motionReport.pass ? "PASS" : "FAIL"}`,
  );
  console.log(
    `font metrics (Chromium, 44px/800): ${fontMetrics.map((m) => `${m.scene}:${m.width}x${m.height}${m.fits ? "" : " FAIL"}`).join(" ")}`,
  );

  mkdirSync(path.join(process.cwd(), "out"), { recursive: true });
  writeFileSync(
    path.join(process.cwd(), "out/check-frames-report.json"),
    JSON.stringify({ video, probe: info, rows, fontMetrics, motion: motionReport, failures }, null, 2),
  );
  console.log(failures === 0 ? "RESULT: PASS" : `RESULT: FAIL (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
