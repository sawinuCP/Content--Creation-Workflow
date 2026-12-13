import { stat } from "node:fs/promises";
import type { QCFinding, QCReport } from "@content-workflow/domain-schemas";
import { runProcess, sha256File } from "./runner.js";
import { assertCaptionsInSafeArea } from "./ass.js";

export async function runTechnicalQc(opts: {
  ffmpegPath: string;
  ffprobePath: string;
  mediaPath: string;
  expected: { width: number; height: number; fps: number; durationMs: number };
}): Promise<QCReport> {
  const findings: QCFinding[] = [];
  try {
    await runProcess(opts.ffmpegPath, ["-v", "error", "-i", opts.mediaPath, "-map", "0:v:0", "-f", "null", "-"], {
      timeoutMs: 30_000,
    });
  } catch {
    findings.push(err("decode-ffmpeg-video", "FFmpeg could not decode the video stream"));
  }
  try {
    await runProcess(opts.ffmpegPath, ["-v", "error", "-i", opts.mediaPath, "-map", "0:a:0", "-f", "null", "-"], {
      timeoutMs: 30_000,
    });
  } catch {
    findings.push(err("decode-ffmpeg-audio", "FFmpeg could not decode the audio stream"));
  }
  const { stdout } = await runProcess(opts.ffprobePath, [
    "-v",
    "error",
    "-show_entries",
    "format=duration,size,format_name:stream=codec_name,codec_type,width,height,avg_frame_rate,pix_fmt",
    "-of",
    "json",
    opts.mediaPath,
  ], { timeoutMs: 20_000 });
  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string; size?: string; format_name?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      avg_frame_rate?: string;
      pix_fmt?: string;
    }>;
  };
  const video = parsed.streams?.find((s) => s.codec_type === "video");
  const audio = parsed.streams?.find((s) => s.codec_type === "audio");
  const durationMs = Math.round(Number(parsed.format?.duration ?? 0) * 1000);
  const fps = parseFps(video?.avg_frame_rate);
  if (!video) findings.push(err("no-video", "Missing video stream"));
  if (!audio) findings.push(err("no-audio", "Missing audio stream"));
  if (video?.width !== opts.expected.width || video?.height !== opts.expected.height) {
    findings.push(err("dimensions", `Expected ${opts.expected.width}x${opts.expected.height}, got ${video?.width}x${video?.height}`));
  }
  if (video?.codec_name && !/h264|avc/.test(video.codec_name)) {
    findings.push(err("codec-video", `Expected h264, got ${video.codec_name}`));
  }
  if (audio?.codec_name && audio.codec_name !== "aac") {
    findings.push(err("codec-audio", `Expected aac, got ${audio.codec_name}`));
  }
  if (video?.pix_fmt && video.pix_fmt !== "yuv420p") {
    findings.push(err("pix-fmt", `Expected yuv420p, got ${video.pix_fmt}`));
  }
  if (fps && Math.abs(fps - opts.expected.fps) > 0.15) {
    findings.push(err("fps", `Expected ${opts.expected.fps} fps, got ${fps}`));
  }
  if (Math.abs(durationMs - opts.expected.durationMs) > 250) {
    findings.push(err("duration", `Duration ${durationMs}ms outside ±250ms of ${opts.expected.durationMs}ms`));
  }

  let seekable = false;
  try {
    const mid = Math.max(0.04, (opts.expected.durationMs / 2000));
    await runProcess(opts.ffmpegPath, ["-ss", mid.toFixed(3), "-i", opts.mediaPath, "-frames:v", "1", "-f", "null", "-"], {
      timeoutMs: 20_000,
    });
    seekable = true;
  } catch {
    findings.push(err("seek", "Output is not seekable"));
  }

  const silence = await runProcess(opts.ffmpegPath, ["-i", opts.mediaPath, "-af", "silencedetect=noise=-40dB:d=1.5", "-f", "null", "-"], {
    timeoutMs: 30_000,
  }).catch((e: unknown) => ({ stdout: "", stderr: String(e) }));
  const silenceText = `${silence.stdout}\n${silence.stderr}`;
  if (/silence_duration:\s*([2-9]\d*\.\d+|[2-9]\d+)/.test(silenceText)) {
    findings.push(err("silence", "Excessive silence on the mixed soundtrack"));
  }

  const black = await runProcess(opts.ffmpegPath, ["-i", opts.mediaPath, "-vf", "blackdetect=d=0.8:pic_th=0.98", "-f", "null", "-"], {
    timeoutMs: 30_000,
  }).catch((e: unknown) => ({ stdout: "", stderr: String(e) }));
  if (/black_duration:/.test(`${black.stdout}\n${black.stderr}`)) {
    findings.push(warn("black-frames", "Black-frame run detected"));
  }

  const frozen = await runProcess(opts.ffmpegPath, ["-i", opts.mediaPath, "-vf", "freezedetect=n=-60dB:d=2", "-f", "null", "-"], {
    timeoutMs: 30_000,
  }).catch((e: unknown) => ({ stdout: "", stderr: String(e) }));
  if (/freeze_duration:/.test(`${frozen.stdout}\n${frozen.stderr}`)) {
    findings.push(warn("frozen-frames", "Frozen-frame run detected"));
  }

  for (const code of assertCaptionsInSafeArea(opts.expected)) {
    findings.push(err("captions-safe", code));
  }

  const st = await stat(opts.mediaPath);
  if (st.size < 2048) findings.push(err("filesize", "Output file is too small"));
  const checksum = await sha256File(opts.mediaPath);

  const blocking = findings.filter((f) => f.severity === "error");
  return {
    schemaVersion: "1.0",
    passed: blocking.length === 0,
    findings,
    width: video?.width,
    height: video?.height,
    fps,
    durationMs,
    videoCodec: video?.codec_name,
    audioCodec: audio?.codec_name,
    pixelFormat: video?.pix_fmt,
    fileSizeBytes: st.size,
    checksum,
    seekable,
  };
}

function parseFps(rate?: string): number | undefined {
  if (!rate || rate === "0/0") return undefined;
  const [a, b] = rate.split("/").map(Number);
  if (!b) return a;
  return a / b;
}

function err(code: string, message: string): QCFinding {
  return { code, severity: "error", message };
}
function warn(code: string, message: string): QCFinding {
  return { code, severity: "warning", message };
}
