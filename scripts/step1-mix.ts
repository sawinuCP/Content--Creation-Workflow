/**
 * Step 1: render the episode-D stems, duck the bed by measured speech
 * intervals, normalise loudness, and measure the duck depth the way Prompt 13
 * defines it (RMS during speech vs gaps, 150 ms boundary exclusion).
 *
 * Writes stems to out/stems/, the mix to out/mix-final.wav and a report to
 * out/mix-index.txt.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { runProcess } from "@content-workflow/media-production-tool";
import {
  decodePcm16Wav,
  detectSpeechIntervals,
  duckVolumeFilter,
  measureDuckDepthDb,
} from "@content-workflow/media-production-tool";

const ROOT = process.cwd();
const FF = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
const gain = (db: number) => Math.pow(10, db / 20).toFixed(4);

async function ffprobeDuration(file: string): Promise<number> {
  const { stdout } = await runProcess(FFPROBE, [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ]);
  return Number(stdout.trim());
}

async function ebur128(file: string): Promise<{ lufs: number; tp: number }> {
  const { stderr } = await runProcess(FF, [
    "-hide_banner",
    "-nostats",
    "-i",
    file,
    "-af",
    "ebur128=peak=true",
    "-f",
    "null",
    "-",
  ]);
  const lufs = [...stderr.matchAll(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/g)].at(-1);
  const tp = [...stderr.matchAll(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/g)].at(-1);
  if (!lufs || !tp) throw new Error("could not parse ebur128 output");
  return { lufs: Number(lufs[1]), tp: Number(tp[1]) };
}

async function main(): Promise<void> {
  const cfg = JSON.parse(await readFile(path.join(ROOT, "config", "audio.json"), "utf8")) as Record<
    string,
    number
  >;

  const segmented = path.join(ROOT, "out", "narration-seg.wav");
  const narrationWav = (await readFile(segmented).then(() => true).catch(() => false))
    ? segmented
    : path.join(ROOT, "out", "narration-episode-d.wav");
  const stemsDir = path.join(ROOT, "out", "stems");
  await mkdir(stemsDir, { recursive: true });

  const voice = path.join(stemsDir, "voice.wav");
  const music = path.join(stemsDir, "music.wav");
  const sfx = path.join(stemsDir, "sfx.wav");
  const musicDucked = path.join(stemsDir, "music-ducked.wav");
  const sfxDucked = path.join(stemsDir, "sfx-ducked.wav");
  const premix = path.join(stemsDir, "premix.wav");
  const final = path.join(ROOT, "out", "mix-final.wav");

  const narrationDuration = await ffprobeDuration(narrationWav);
  const d = narrationDuration.toFixed(6);

  // Placeholder bed and SFX (same labelled placeholders as Prompt 12).
  await runProcess(FF, [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=220:sample_rate=48000:duration=${d}`,
    "-ac",
    "2",
    "-c:a",
    "pcm_s16le",
    path.join(ROOT, "out", "music-bed.wav"),
  ]);
  await runProcess(
    FF,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=1200:sample_rate=48000:duration=0.15",
      "-filter_complex",
      "[0:a]asplit=3[a][b][c];[a]adelay=200|200[x];[b]adelay=10000|10000[y];" +
        `[c]adelay=20000|20000[z];[x][y][z]amix=inputs=3:duration=longest,apad=whole_dur=${d}[out]`,
      "-map",
      "[out]",
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      path.join(ROOT, "out", "sfx.wav"),
    ],
    { allowFilterGraph: true },
  );

  // Stems: one gain stage per bus from config/audio.json.
  const renderStem = async (input: string, output: string, gainDb: number): Promise<void> => {
    await runProcess(FF, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      input,
      "-af",
      `volume=${gain(gainDb)},aresample=48000`,
      "-ac",
      "2",
      "-ar",
      "48000",
      "-c:a",
      "pcm_s16le",
      output,
    ]);
  };
  await renderStem(narrationWav, voice, cfg.voiceLevelDb);
  await renderStem(path.join(ROOT, "out", "music-bed.wav"), music, cfg.musicLevelDb);
  await renderStem(path.join(ROOT, "out", "sfx.wav"), sfx, cfg.sfxLevelDb);

  // VAD: the one speech map every duck uses.
  const detected = await detectSpeechIntervals(FF, voice, narrationDuration);
  if (detected.intervals.length < 2) {
    throw new Error(`VAD found ${detected.intervals.length} speech interval(s); need at least 2`);
  }
  await writeFile(path.join(stemsDir, "silencedetect.txt"), detected.raw, "utf8");

  const renderDucked = async (input: string, output: string, depthDb: number): Promise<void> => {
    await runProcess(FF, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      input,
      "-af",
      duckVolumeFilter(detected.intervals, depthDb),
      "-ac",
      "2",
      "-ar",
      "48000",
      "-c:a",
      "pcm_s16le",
      output,
    ]);
  };
  await renderDucked(music, musicDucked, cfg.musicDuckDepthDb);
  await renderDucked(sfx, sfxDucked, cfg.sfxDuckDepthDb);

  // Stems are summed flat (normalize=0) so measured levels are the config levels.
  await runProcess(
    FF,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      voice,
      "-i",
      musicDucked,
      "-i",
      sfxDucked,
      "-filter_complex",
      "[0:a][1:a][2:a]amix=inputs=3:duration=first:normalize=0[out]",
      "-map",
      "[out]",
      "-ac",
      "2",
      "-ar",
      "48000",
      "-c:a",
      "pcm_s16le",
      premix,
    ],
    { allowFilterGraph: true },
  );

  // Two-pass loudnorm to config/audio.json targets (TP 0.5 dB under the ceiling).
  const targetI = cfg.targetLufs;
  const targetTp = cfg.truePeakDb - 0.5;
  const measure = await runProcess(FF, [
    "-hide_banner",
    "-nostats",
    "-i",
    premix,
    "-af",
    `loudnorm=I=${targetI}:TP=${targetTp}:LRA=11:print_format=json`,
    "-f",
    "null",
    "-",
  ]);
  const jsonStart = measure.stderr.lastIndexOf("{");
  const jsonEnd = measure.stderr.lastIndexOf("}");
  if (jsonStart < 0 || jsonEnd < 0) throw new Error("could not parse loudnorm JSON");
  const ln = JSON.parse(measure.stderr.slice(jsonStart, jsonEnd + 1)) as Record<string, string>;
  await runProcess(FF, [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-i",
    premix,
    "-af",
    `loudnorm=I=${targetI}:TP=${targetTp}:LRA=11:` +
      `measured_I=${ln.input_i}:measured_TP=${ln.input_tp}:measured_LRA=${ln.input_lra}:` +
      `measured_thresh=${ln.input_thresh}:offset=${ln.target_offset}:linear=true`,
    "-ac",
    "2",
    "-ar",
    "48000",
    "-c:a",
    "pcm_s16le",
    final,
  ]);

  // Measurement: bed stem alone, speech vs gap RMS, 150 ms excluded.
  const musicWav = decodePcm16Wav(await readFile(musicDucked));
  const sfxWav = decodePcm16Wav(await readFile(sfxDucked));
  const musicDepth = measureDuckDepthDb(
    musicWav.samples,
    musicWav.sampleRate,
    musicWav.durationSec,
    detected.intervals,
    0.15,
  );
  const sfxDepth = measureDuckDepthDb(
    sfxWav.samples,
    sfxWav.sampleRate,
    sfxWav.durationSec,
    detected.intervals,
    0.15,
  );

  const finalMetrics = await ebur128(final);
  const finalDuration = await ffprobeDuration(final);

  const lines = [
    "Step 1 audible mix — ducking measured per Prompt 13 definition",
    "",
    "Bed/SFX: out/music-bed.wav is a 220 Hz sine; out/sfx.wav is three 1200 Hz pings.",
    `Narration: ${path.relative(ROOT, narrationWav)} (Kokoro, Step 3 segmented)`,
    "",
    `config/audio.json: ${JSON.stringify(cfg)}`,
    `VAD: ffmpeg silencedetect=noise=-35dB:d=0.25; speechIntervals=${detected.intervals.length}` +
      ` gaps=${detected.intervals.length - 1} (raw: out/stems/silencedetect.txt)`,
    `musicGain=${gain(cfg.musicLevelDb)} sfxGain=${gain(cfg.sfxLevelDb)} voiceGain=${gain(cfg.voiceLevelDb)}`,
    `ducking: volume automation at ${cfg.musicDuckDepthDb} dB (music) and ${cfg.sfxDuckDepthDb} dB (sfx), 10 ms ramps`,
    "",
    `narrationDurationSec=${d}`,
    `mixDurationSec=${finalDuration.toFixed(6)}`,
    `durationDeltaSec=${Math.abs(finalDuration - narrationDuration).toFixed(6)}`,
    `targetLufs=${targetI} truePeakCeilingDb=${cfg.truePeakDb} appliedTruePeakDb=${targetTp}`,
    `finalIntegratedLufs=${finalMetrics.lufs}`,
    `finalTruePeakDbfs=${finalMetrics.tp}`,
    "",
    `musicSpeechRmsDb=${musicDepth.speechRmsDb?.toFixed(2)} gapRmsDb=${musicDepth.gapRmsDb?.toFixed(2)} ` +
      `duckDepthDb=${musicDepth.depthDb?.toFixed(2)} (required >= 8)`,
    `sfxSpeechRmsDb=${sfxDepth.speechRmsDb?.toFixed(2)} gapRmsDb=${sfxDepth.gapRmsDb?.toFixed(2)} ` +
      `duckDepthDb=${sfxDepth.depthDb?.toFixed(2)}`,
    "",
    `stems=${stemsDir}`,
    `output=${final}`,
    "",
  ];
  const pass =
    (musicDepth.depthDb ?? -Infinity) >= 8 &&
    Math.abs(finalMetrics.lufs - targetI) <= 1.5 &&
    finalMetrics.tp <= cfg.truePeakDb &&
    Math.abs(finalDuration - narrationDuration) <= 0.1;
  lines.push(`PASS=${pass}`);
  const report = lines.join("\n") + "\n";
  await writeFile(path.join(ROOT, "out", "mix-index.txt"), report, "utf8");
  console.log(report);
  process.exit(pass ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
