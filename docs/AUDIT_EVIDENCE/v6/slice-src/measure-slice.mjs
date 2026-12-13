import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

/**
 * Measure fixture-A pixels and fail loudly.
 *
 * Checks:
 *  - 1080x1920, 30 fps, 10-15 s, audio present
 *  - caption bounding box inside safe zone (top 290, bottom 420, left 60, right 130)
 *  - caption contrast ratio from sampled text/background pixels >= 4.5
 *  - source card present for >= 3 s frame-by-frame
 *  - action-bar strips (right 130 px, bottom 420 px) contain background only
 *
 * Usage: node measure-slice.mjs <video> <framesDir> <reportJson>
 */

const [, , video, framesDir, reportPath] = process.argv;
const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";

const W = 1080;
const H = 1920;
const SAFE = { top: 290, bottom: 420, left: 60, right: 130 };
const CONTENT_BOTTOM = H - SAFE.bottom; // 1500
const CONTENT_RIGHT = W - SAFE.right; // 950

const failures = [];
function check(condition, message) {
  if (!condition) failures.push(message);
}

function run(bin, args, maxBuffer = 64 * 1024 * 1024) {
  const r = spawnSync(bin, args, { maxBuffer });
  if (r.status !== 0) throw new Error(`${bin} failed: ${r.stderr?.toString() ?? r.status}`);
  return r.stdout;
}

// --- probe ---
const probe = JSON.parse(
  run(FFPROBE, [
    "-v", "error",
    "-show_entries", "format=duration:stream=codec_name,codec_type,width,height,r_frame_rate",
    "-of", "json", video,
  ]).toString(),
);
const videoStream = probe.streams.find((s) => s.codec_type === "video");
const audioStream = probe.streams.find((s) => s.codec_type === "audio");
const durationSec = Number(probe.format.duration);
const fps = videoStream ? Number(videoStream.r_frame_rate.split("/")[0]) / Number(videoStream.r_frame_rate.split("/")[1]) : 0;

const dimsOk = videoStream?.width === W && videoStream?.height === H;
check(dimsOk, `expected ${W}x${H}, got ${videoStream?.width}x${videoStream?.height}`);
check(Math.abs(fps - 30) < 0.01, `expected 30 fps, got ${fps}`);
check(durationSec >= 10 && durationSec <= 15, `expected 10-15 s, got ${durationSec}s`);
check(Boolean(audioStream), "expected an audio stream");

// --- helpers ---
function srgbToLinear(v) {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminance(r, g, b) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}
function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

async function frameRaw(file) {
  const raw = run(FFMPEG, ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  if (raw.length !== W * H * 3) throw new Error(`frame ${file} is ${raw.length} bytes, expected ${W * H * 3}`);
  return raw;
}

function px(raw, x, y) {
  const i = (y * W + x) * 3;
  return [raw[i], raw[i + 1], raw[i + 2]];
}

// --- per-frame checks on the 12 extracted stills ---
const frameResults = [];
for (let n = 1; n <= 12; n += 1) {
  const file = `${framesDir}/frame-${String(n).padStart(2, "0")}.png`;
  const raw = await frameRaw(file);

  // Caption bbox: bright pixels in the caption band region.
  let minX = W, minY = H, maxX = -1, maxY = -1, bright = 0;
  const lums = [];
  for (let y = 1250; y < 1550; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const [r, g, b] = px(raw, x, y);
      if (r > 215 && g > 215 && b > 215) {
        bright += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  check(bright > 1000, `frame ${n}: caption text not found (bright pixels=${bright})`);
  check(minX >= SAFE.left && maxX <= CONTENT_RIGHT, `frame ${n}: caption x ${minX}-${maxX} outside [${SAFE.left}, ${CONTENT_RIGHT}]`);
  check(minY >= SAFE.top && maxY <= CONTENT_BOTTOM, `frame ${n}: caption y ${minY}-${maxY} outside [${SAFE.top}, ${CONTENT_BOTTOM}]`);

  // Contrast inside the caption bbox: 5th/95th percentile luminance.
  if (maxX >= minX && maxY >= minY) {
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const [r, g, b] = px(raw, x, y);
        lums.push(luminance(r, g, b));
      }
    }
  }
  lums.sort((a, b) => a - b);
  const l05 = percentile(lums, 5);
  const l95 = percentile(lums, 95);
  const ratio = Math.round(((l95 + 0.05) / (l05 + 0.05)) * 100) / 100;
  check(ratio >= 4.5, `frame ${n}: caption contrast ${ratio}:1 below 4.5`);

  // Action-bar strips: count pixels that differ from the flat background.
  const bg = px(raw, 40, 20);
  let nonBg = 0;
  for (let y = 0; y < H; y += 1) {
    for (let x = CONTENT_RIGHT; x < W; x += 1) {
      const [r, g, b] = px(raw, x, y);
      if (Math.max(Math.abs(r - bg[0]), Math.abs(g - bg[1]), Math.abs(b - bg[2])) > 60) nonBg += 1;
    }
  }
  for (let y = CONTENT_BOTTOM; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const [r, g, b] = px(raw, x, y);
      if (Math.max(Math.abs(r - bg[0]), Math.abs(g - bg[1]), Math.abs(b - bg[2])) > 60) nonBg += 1;
    }
  }
  check(nonBg <= 20, `frame ${n}: ${nonBg} non-background pixels in the action-bar strips (max 20)`);

  // Mouth patch: dark pixels on the active character's face.
  const charA = n <= 4 || n >= 9; // t = 0.5..3.5 or 8.5..11.5
  const mouth = charA
    ? { x0: 225, x1: 275, y0: 715, y1: 770 }
    : { x0: 695, x1: 745, y0: 535, y1: 590 };
  let mouthDark = 0;
  for (let y = mouth.y0; y < mouth.y1; y += 1) {
    for (let x = mouth.x0; x < mouth.x1; x += 1) {
      const [r, g, b] = px(raw, x, y);
      if (Math.max(r, g, b) < 90) mouthDark += 1;
    }
  }

  frameResults.push({
    frame: n,
    captionBox: { x0: minX, y0: minY, x1: maxX, y1: maxY, brightPixels: bright },
    captionContrast: ratio,
    actionBarNonBgPixels: nonBg,
    mouthDarkPixels: mouthDark,
  });
}

// --- source card frame-by-frame over the whole video ---
const SW = 135;
const SH = 240;
const rawVideo = run(
  FFMPEG,
  ["-v", "error", "-i", video, "-vf", `scale=${SW}:${SH}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
  512 * 1024 * 1024,
);
const frameBytes = SW * SH * 3;
const totalVideoFrames = Math.floor(rawVideo.length / frameBytes);
check(totalVideoFrames >= 300, `expected >=300 decoded frames, got ${totalVideoFrames}`);

function meanPatch(frame, x0, y0, size) {
  let r = 0, g = 0, b = 0, c = 0;
  for (let y = y0; y < y0 + size; y += 1) {
    for (let x = x0; x < x0 + size; x += 1) {
      const i = frame * frameBytes + (y * SW + x) * 3;
      r += rawVideo[i];
      g += rawVideo[i + 1];
      b += rawVideo[i + 2];
      c += 1;
    }
  }
  return [r / c, g / c, b / c];
}

// Card signature: empty card surface near the top-right of the card.
const sx = Math.floor(900 / (W / SW));
const sy = Math.floor(950 / (H / SH));
const cardPresent = [];
for (let f = 0; f < totalVideoFrames; f += 1) {
  const [r, g, b] = meanPatch(f, sx, sy, 3);
  cardPresent.push(r > 200 && g > 200 && b > 195);
}
let bestRun = 0, bestStart = -1, streak = 0, streakStart = -1;
for (let f = 0; f < cardPresent.length; f += 1) {
  if (cardPresent[f]) {
    if (streak === 0) streakStart = f;
    streak += 1;
    if (streak > bestRun) {
      bestRun = streak;
      bestStart = streakStart;
    }
  } else {
    streak = 0;
  }
}
const cardSeconds = Math.round((bestRun / fps) * 100) / 100;
check(bestRun >= 90, `source card visible for ${bestRun} frames (${cardSeconds}s), need >= 90 frames (3s)`);

// --- mouth envelope correlation (informational) ---
const envelope = JSON.parse(await readFile(new URL("./envelope.json", import.meta.url), "utf8"));
const sampledEnvelope = frameResults.map((f) => envelope[Math.min(envelope.length - 1, Math.round((0.5 + (f.frame - 1)) * 30))]);
const mouths = frameResults.map((f) => f.mouthDarkPixels);
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const me = mean(sampledEnvelope);
const mm = mean(mouths);
let cov = 0, ve = 0, vm = 0;
for (let i = 0; i < mouths.length; i += 1) {
  cov += (sampledEnvelope[i] - me) * (mouths[i] - mm);
  ve += (sampledEnvelope[i] - me) ** 2;
  vm += (mouths[i] - mm) ** 2;
}
const correlation = ve > 0 && vm > 0 ? Math.round((cov / Math.sqrt(ve * vm)) * 1000) / 1000 : 0;
const distinctMouthStates = new Set(mouths.map((v) => Math.round(v / 40))).size;

const report = {
  video,
  probe: {
    width: videoStream?.width,
    height: videoStream?.height,
    fps,
    durationSec,
    hasAudio: Boolean(audioStream),
    videoCodec: videoStream?.codec_name,
    audioCodec: audioStream?.codec_name,
  },
  safeZones: SAFE,
  checks: {
    dimensions: dimsOk,
    captionBox: frameResults.map((f) => f.captionBox),
    captionContrast: frameResults.map((f) => f.captionContrast),
    actionBarNonBgPixels: frameResults.map((f) => f.actionBarNonBgPixels),
    sourceCard: { runFrames: bestRun, runSeconds: cardSeconds, firstFrame: bestStart, totalVideoFrames },
    mouthEnvelope: { correlation, distinctMouthStates, sampledEnvelope, mouthDarkPixels: mouths },
  },
  pass: failures.length === 0,
  failures,
};

await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log(JSON.stringify({ pass: report.pass, failures, sourceCard: report.checks.sourceCard, mouthEnvelope: { correlation, distinctMouthStates } }, null, 2));
if (!report.pass) {
  console.error(`MEASUREMENT FAILED:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
