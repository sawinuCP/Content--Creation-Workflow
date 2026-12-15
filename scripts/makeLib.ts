/** Pure helpers for `npm run make`: subtitles, transcript, QC verdict, hashes. No I/O. */
import { createHash } from "node:crypto";
import type { QCFinding, QCReport } from "@content-workflow/domain-schemas";
import type { CaptionPage } from "../packages/composition-templates/src/kit/captionPages.js";

export function srtTime(sec: number): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

/** One cue per caption page; a cue never starts before the previous one ends. */
export function srtFromPages(pages: CaptionPage[]): string {
  let lastEnd = 0;
  const blocks = pages.map((page, i) => {
    const start = Math.max(page.startSec, lastEnd);
    const end = Math.max(page.endSec, start + 0.2);
    lastEnd = end;
    return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${page.text}\n`;
  });
  return `${blocks.join("\n")}`;
}

export function transcriptFromBeats(beats: Array<{ spokenText: string }>): string {
  return `${beats.map((b) => b.spokenText.trim()).join("\n\n")}\n`;
}

export function sha256(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export interface ProbeFacts {
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  videoCodec: string;
  audioCodec: string;
  pixelFormat: string;
  fileSizeBytes: number;
  integratedLufs: number;
  truePeakDb: number;
  meanVolumeDb: number;
  seekable: boolean;
}

export interface QcLimits {
  width: number;
  height: number;
  fps: number;
  minDurationMs: number;
  maxDurationMs: number;
  targetLufs: number;
  lufsTolerance: number;
  truePeakCeilingDb: number;
}

export const DEFAULT_QC_LIMITS: Omit<QcLimits, "minDurationMs" | "maxDurationMs"> = {
  width: 1080,
  height: 1920,
  fps: 30,
  targetLufs: -14,
  lufsTolerance: 1.5,
  truePeakCeilingDb: -1,
};

/** Every rule is a real comparison; the report passes only when no error finding exists. */
export function evaluateQc(facts: ProbeFacts, limits: QcLimits): QCReport {
  const findings: QCFinding[] = [];
  const err = (code: string, message: string) => findings.push({ code, severity: "error", message });
  if (facts.width !== limits.width || facts.height !== limits.height)
    err("QC_RESOLUTION", `expected ${limits.width}x${limits.height}, got ${facts.width}x${facts.height}`);
  if (Math.abs(facts.fps - limits.fps) > 0.01) err("QC_FPS", `expected ${limits.fps} fps, got ${facts.fps}`);
  if (facts.videoCodec !== "h264") err("QC_VIDEO_CODEC", `expected h264, got ${facts.videoCodec}`);
  if (facts.audioCodec !== "aac") err("QC_AUDIO_CODEC", `expected aac, got ${facts.audioCodec}`);
  if (facts.pixelFormat !== "yuv420p") err("QC_PIXEL_FORMAT", `expected yuv420p, got ${facts.pixelFormat}`);
  if (facts.durationMs < limits.minDurationMs || facts.durationMs > limits.maxDurationMs)
    err("QC_DURATION", `${facts.durationMs} ms is outside ${limits.minDurationMs}-${limits.maxDurationMs} ms`);
  if (!(facts.meanVolumeDb > -35)) err("QC_SILENT", `mean volume ${facts.meanVolumeDb} dB is silent or too quiet`);
  if (Math.abs(facts.integratedLufs - limits.targetLufs) > limits.lufsTolerance)
    err("QC_LOUDNESS", `integrated ${facts.integratedLufs} LUFS is not within ${limits.lufsTolerance} of ${limits.targetLufs}`);
  if (facts.truePeakDb > limits.truePeakCeilingDb)
    err("QC_TRUE_PEAK", `true peak ${facts.truePeakDb} dBTP is above ${limits.truePeakCeilingDb}`);
  if (!facts.seekable) err("QC_SEEKABLE", "moov atom is not at the start (faststart missing)");
  return {
    schemaVersion: "1.0",
    passed: !findings.some((f) => f.severity === "error"),
    findings,
    width: facts.width,
    height: facts.height,
    fps: facts.fps,
    durationMs: facts.durationMs,
    videoCodec: facts.videoCodec,
    audioCodec: facts.audioCodec,
    pixelFormat: facts.pixelFormat,
    fileSizeBytes: facts.fileSizeBytes,
    seekable: facts.seekable,
    integratedLufs: facts.integratedLufs,
    truePeakDb: facts.truePeakDb,
  };
}

/** Parse the summary block printed by `ffmpeg -af ebur128=peak=true`. */
export function parseEbur128(stderr: string): { integratedLufs: number; truePeakDb: number } | null {
  const tail = stderr.slice(stderr.lastIndexOf("Summary:"));
  const i = /I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/.exec(tail);
  const p = /True peak:[\s\S]*?Peak:\s+(-?\d+(?:\.\d+)?)\s+dBFS/.exec(tail);
  if (!i || !p) return null;
  return { integratedLufs: Number(i[1]), truePeakDb: Number(p[1]) };
}

export function parseFraction(value: string): number {
  const [n, d] = value.split("/").map(Number);
  return d ? n / d : n;
}
