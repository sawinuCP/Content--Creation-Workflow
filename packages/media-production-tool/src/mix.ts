import path from "node:path";
import { resolveContained } from "@content-workflow/local-storage";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { runProcess } from "./runner.js";
import { loadAudioConfig, type AudioConfig } from "./audioConfig.js";
import { detectSpeechIntervals, duckVolumeFilter, type Interval } from "./audioDucking.js";

let cachedAudioConfig: AudioConfig | undefined;

/** Lazily load and cache `config/audio.json` so the mixer has one source of levels. */
function audioConfig(): AudioConfig {
  cachedAudioConfig ??= loadAudioConfig();
  return cachedAudioConfig;
}

export type AudioMixOptions = {
  hasMusic: boolean;
  hasSfx: boolean;
  duckUnderNarration: boolean;
  /** Music input index. Defaults to 2 (input 0 is video, 1 is narration). */
  musicInput?: number;
  /** SFX input index. Defaults to 3. */
  sfxInput?: number;
  musicGainDb?: number;
  sfxGainDb?: number;
  voiceGainDb?: number;
  musicDuckDepthDb?: number;
  sfxDuckDepthDb?: number;
  /**
   * Speech intervals from `detectSpeechIntervals()`. Required when
   * `duckUnderNarration` is true: the mixer ducks deterministically per
   * interval instead of relying on a level-threshold compressor.
   */
  speechIntervals?: Interval[];
};

export function musicMixFilter(opts: {
  duckUnderNarration: boolean;
  musicGainDb?: number;
  speechIntervals?: Interval[];
  musicDuckDepthDb?: number;
}): string {
  return audioMixFilter({
    hasMusic: true,
    hasSfx: false,
    duckUnderNarration: opts.duckUnderNarration,
    musicGainDb: opts.musicGainDb,
    musicDuckDepthDb: opts.musicDuckDepthDb,
    speechIntervals: opts.speechIntervals,
  });
}

export function audioMixFilter(opts: AudioMixOptions): string {
  const cfg = audioConfig();
  if (opts.duckUnderNarration && (!opts.speechIntervals || opts.speechIntervals.length === 0)) {
    throw new Error("ducking requires speech intervals from detectSpeechIntervals()");
  }
  const musicGain = Math.pow(10, (opts.musicGainDb ?? cfg.musicLevelDb) / 20).toFixed(4);
  const sfxGain = Math.pow(10, (opts.sfxGainDb ?? cfg.sfxLevelDb) / 20).toFixed(4);
  const voiceGain = Math.pow(10, (opts.voiceGainDb ?? cfg.voiceLevelDb) / 20).toFixed(4);
  const musicDepth = opts.musicDuckDepthDb ?? cfg.musicDuckDepthDb;
  const sfxDepth = opts.sfxDuckDepthDb ?? cfg.sfxDuckDepthDb;
  const musicInput = opts.musicInput ?? 2;
  const sfxInput = opts.sfxInput ?? 3;

  const parts: string[] = [];
  parts.push(
    `[1:a]volume=${voiceGain},aresample=48000,` +
      `aformat=sample_fmts=fltp:channel_layouts=stereo[voice]`,
  );

  const bedLabels: string[] = [];
  if (opts.hasMusic) {
    const ducked = opts.duckUnderNarration
      ? `,${duckVolumeFilter(opts.speechIntervals!, musicDepth)}`
      : "";
    parts.push(
      `[${musicInput}:a]volume=${musicGain},aresample=48000,` +
        `aformat=sample_fmts=fltp:channel_layouts=stereo${ducked}[mus]`,
    );
    bedLabels.push("[mus]");
  }
  if (opts.hasSfx) {
    const ducked = opts.duckUnderNarration
      ? `,${duckVolumeFilter(opts.speechIntervals!, sfxDepth)}`
      : "";
    parts.push(
      `[${sfxInput}:a]volume=${sfxGain},aresample=48000,` +
        `aformat=sample_fmts=fltp:channel_layouts=stereo${ducked}[sfx]`,
    );
    bedLabels.push("[sfx]");
  }

  if (bedLabels.length === 2) {
    parts.push(`${bedLabels.join("")}amix=inputs=2:duration=first:normalize=0[bed]`);
  } else if (bedLabels.length === 1) {
    parts.push(`${bedLabels[0]}anull[bed]`);
  } else {
    throw new Error("audioMixFilter needs at least music or sfx");
  }
  parts.push(`[voice][bed]amix=inputs=2:duration=first:normalize=0[a]`);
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
    let speechIntervals: Interval[] | undefined;
    if (manifest.audio.duckUnderNarration) {
      const detected = await detectSpeechIntervals(
        ffmpegPath,
        narration,
        manifest.output.durationMs / 1000,
      );
      if (detected.intervals.length === 0) {
        throw new Error("ducking requested but no speech was detected in the narration");
      }
      speechIntervals = detected.intervals;
    }
    args.push(
      "-filter_complex",
      audioMixFilter({
        hasMusic,
        hasSfx,
        duckUnderNarration: manifest.audio.duckUnderNarration,
        musicGainDb: manifest.audio.musicGainDb,
        sfxGainDb: manifest.audio.sfxGainDb,
        speechIntervals,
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
