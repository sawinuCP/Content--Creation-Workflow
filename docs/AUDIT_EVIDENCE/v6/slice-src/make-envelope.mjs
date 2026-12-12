import { readFile, writeFile } from "node:fs/promises";

/**
 * Compute a per-video-frame RMS amplitude envelope from a PCM WAV, then write
 * the Remotion job file. The mouth is driven by this real envelope, not a
 * hardcoded animation.
 *
 * Usage: node make-envelope.mjs <wav> <job.json> <envelope.json> <outputVideoPath>
 */

const [, , wavPath, jobPath, envelopePath, outputPath] = process.argv;
const FPS = 30;
const DURATION_MS = 12_000;
const FRAMES = (DURATION_MS / 1000) * FPS;

const buf = await readFile(wavPath);
if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
  throw new Error("Not a RIFF/WAVE file");
}

// Walk chunks to find fmt and data.
let offset = 12;
let fmt = null;
let data = null;
while (offset + 8 <= buf.length) {
  const id = buf.toString("ascii", offset, offset + 4);
  const size = buf.readUInt32LE(offset + 4);
  const body = offset + 8;
  if (id === "fmt ") {
    fmt = {
      audioFormat: buf.readUInt16LE(body),
      channels: buf.readUInt16LE(body + 2),
      sampleRate: buf.readUInt32LE(body + 4),
      bitsPerSample: buf.readUInt16LE(body + 14),
    };
  } else if (id === "data") {
    data = buf.subarray(body, body + size);
  }
  offset = body + size + (size % 2);
}
if (!fmt || !data) throw new Error("Missing fmt or data chunk");
if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
  throw new Error(`Expected PCM s16le, got format=${fmt.audioFormat} bits=${fmt.bitsPerSample}`);
}

const bytesPerSample = 2;
const frameBytes = fmt.channels * bytesPerSample;
const totalSamples = Math.floor(data.length / frameBytes);
const samplesPerVideoFrame = fmt.sampleRate / FPS;
const envelope = [];

for (let f = 0; f < FRAMES; f += 1) {
  const start = Math.floor(f * samplesPerVideoFrame);
  const end = Math.min(totalSamples, Math.floor((f + 1) * samplesPerVideoFrame));
  let sum = 0;
  let count = 0;
  for (let i = start; i < end; i += 1) {
    const s = data.readInt16LE(i * frameBytes) / 32768;
    sum += s * s;
    count += 1;
  }
  envelope.push(Math.sqrt(count ? sum / count : 0));
}

const peak = Math.max(...envelope, 1e-9);
const normalized = envelope.map((v) => Math.round((v / peak) * 1000) / 1000);

await writeFile(envelopePath, `${JSON.stringify(normalized, null, 2)}\n`);

const job = {
  entry: "/app/slice/Root.tsx",
  id: "Slice",
  output: outputPath,
  props: {
    envelope: normalized,
    fps: FPS,
    durationMs: DURATION_MS,
    width: 1080,
    height: 1920,
  },
};
await writeFile(jobPath, `${JSON.stringify(job, null, 2)}\n`);

const loud = normalized.filter((v) => v > 0.66).length;
const quiet = normalized.filter((v) => v < 0.33).length;
console.log(
  JSON.stringify({
    event: "envelope",
    wavPath,
    sampleRate: fmt.sampleRate,
    channels: fmt.channels,
    frames: FRAMES,
    peak: Number(peak.toFixed(5)),
    loudFrames: loud,
    quietFrames: quiet,
    midFrames: FRAMES - loud - quiet,
  }),
);
