import path from "node:path";
import { resolveContained } from "@content-workflow/local-storage";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { runProcess } from "./runner.js";
import { loadAudioConfig, type AudioConfig } from "./audioConfig.js";

let cachedAudioConfig: AudioConfig | undefined;

/** Lazily load and cache `config/audio.json` so the mixer has one source of levels. */
function audioConfig(): AudioConfig {
  cachedAudioConfig ??= loadAudioConfig();
  return cachedAudioConfig;
}

export function musicMixFilter(opts: { duckUnderNarration: boolean; musicGainDb?: number }): string {
  return audioMixFilter({
    hasMusic: true,
    hasSfx: false,
    duckUnderNarration: opts.duckUnderNarration,
    musicGainDb: opts.musicGainDb,
  });
}

export function audioMixFilter(opts: {
  hasMusic: boolean;
  hasSfx: boolean;
  duckUnderNarration: boolean;
  musicGainDb?: number;
  sfxGainDb?: number;
}): string {
  const cfg = audioConfig();
  const musicGain = Math.pow(10, (opts.musicGainDb ?? cfg.musicLevelDb) / 20).toFixed(4);
  const sfxGain = Math.pow(10, (opts.sfxGainDb ?? cfg.sfxLevelDb) / 20).toFixed(4);
  // Map the configured music duck depth (dB) to a sidechain gain ratio.
  // 11 dB -> ~3.55. This is an approximation; the exact depth depends on program level.
  const duckRatio = Math.max(1.5, Math.pow(10, cfg.musicDuckDepthDb / 20)).toFixed(2);
  const parts: string[] = [];
  if (opts.hasMusic) parts.push(`[2:a]volume=${musicGain}[mus]`);
  if (opts.hasSfx) {
    const idx = opts.hasMusic ? 3 : 2;
    parts.push(`[${idx}:a]volume=${sfxGain}[sfx]`);
  }
  let bed = "";
  if (opts.hasMusic && opts.hasSfx) bed = "[mus][sfx]amix=inputs=2:duration=first[bed]";
  else if (opts.hasMusic) bed = "[mus]aformat=sample_fmts=fltp[bed]";
  else bed = "[sfx]aformat=sample_fmts=fltp[bed]";
  parts.push(bed);
  if (opts.duckUnderNarration) {
    parts.push(`[bed][1:a]sidechaincompress=threshold=0.08:ratio=${duckRatio}:attack=20:release=250[ducked]`);
    parts.push("[1:a][ducked]amix=inputs=2:duration=first[a]");
  } else {
    parts.push("[1:a][bed]amix=inputs=2:duration=first[a]");
  }
  return parts.join(";");
}

export async function mixAndEncode(
  ffmpegPath: string,
  projectRoot: string,
  manifest: ProductionManifest,
  videoPath: string,
  outputPath: string,
  workDir: string,
): Promise<{ integratedLufs?: number; truePeakDb?: number; warnings: string[] }> {
  const narration = resolveContained(projectRoot, manifest.audio.narration);
  const durationSec = (manifest.output.durationMs / 1000).toFixed(3);
  const muxed = path.join(workDir, "muxed.mp4");
  const args = ["-y", "-i", videoPath, "-i", narration];
  const sfxList = manifest.audio.sfx ?? [];
  const hasMusic = Boolean(manifest.audio.music);
  const hasSfx = sfxList.length > 0;
  if (hasMusic) args.push("-i", resolveContained(projectRoot, manifest.audio.music!));
  if (hasSfx) {
    const mixedSfx = path.join(workDir, "sfx.wav");
    await mixSfx(ffmpegPath, projectRoot, sfxList, mixedSfx);
    args.push("-i", mixedSfx);
  }
  if (hasMusic || hasSfx) {
    args.push(
      "-filter_complex",
      audioMixFilter({
        hasMusic,
        hasSfx,
        duckUnderNarration: manifest.audio.duckUnderNarration,
        musicGainDb: manifest.audio.musicGainDb,
        sfxGainDb: manifest.audio.sfxGainDb,
      }),
      "-map",
      "0:v",
      "-map",
      "[a]",
    );
  } else {
    args.push("-map", "0:v", "-map", "1:a");
  }
  args.push("-c:v", "copy", "-c:a", "aac", "-t", durationSec, muxed);
  await runProcess(ffmpegPath, args, { timeoutMs: 90_000, allowFilterGraph: hasMusic || hasSfx });

  const warnings: string[] = [];
  const I = manifest.audio.targetIntegratedLufs;
  const TP = manifest.audio.truePeakCeilingDb;
  let stdout = "";
  let stderr = "";
  try {
    const loud = await runProcess(
      ffmpegPath,
      [
        "-y",
        "-i",
        muxed,
        "-af",
        `loudnorm=I=${I}:TP=${TP}:print_format=json`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        outputPath,
      ],
      { timeoutMs: 90_000 },
    );
    stdout = loud.stdout;
    stderr = loud.stderr;
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    if (/-inf|NaN/.test(text)) {
      throw new Error("Excessive silence on the mixed soundtrack");
    }
    throw err;
  }
  const blob = `${stdout}\n${stderr}`;
  const jsonMatch = blob.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  let integratedLufs: number | undefined;
  let truePeakDb: number | undefined;
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, string>;
    integratedLufs = Number(parsed.output_i ?? parsed.input_i);
    truePeakDb = Number(parsed.output_tp ?? parsed.input_tp);
    if (truePeakDb !== undefined && truePeakDb > manifest.audio.truePeakCeilingDb + 0.5) {
      warnings.push("true-peak-above-ceiling");
    }
  }
  return { integratedLufs, truePeakDb, warnings };
}

async function mixSfx(ffmpegPath: string, projectRoot: string, rels: string[], outputPath: string): Promise<void> {
  if (rels.length === 1) {
    await runProcess(ffmpegPath, ["-y", "-i", resolveContained(projectRoot, rels[0]), "-ac", "2", outputPath], {
      timeoutMs: 30_000,
    });
    return;
  }
  const args = ["-y"];
  for (const rel of rels) args.push("-i", resolveContained(projectRoot, rel));
  const labels = rels.map((_, i) => `[${i}:a]`).join("");
  args.push("-filter_complex", `${labels}amix=inputs=${rels.length}:duration=longest[a]`, "-map", "[a]", outputPath);
  await runProcess(ffmpegPath, args, { timeoutMs: 60_000, allowFilterGraph: true });
}
