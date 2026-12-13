import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

function run(cmd: string, args: string[]): string {
  const result = spawnSync(cmd, args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`${cmd} failed: ${result.stderr || result.stdout}`);
  }
  return result.stdout + result.stderr;
}

export function measureWavMs(ffprobePath: string, wavPath: string): number {
  const out = run(ffprobePath, ["-v", "error", "-show_entries", "format=duration", "-of", "json", wavPath]);
  return Math.round(Number(JSON.parse(out).format?.duration ?? 0) * 1000);
}

export async function concatWavs(
  ffmpegPath: string,
  inputs: string[],
  outputPath: string,
  pauseMs: number,
): Promise<void> {
  await mkdir(path.dirname(outputPath), { recursive: true });
  const listPath = `${outputPath}.concat.txt`;
  const pausePath = path.join(path.dirname(outputPath), "pause-150.wav");
  const pauseSec = Math.max(0.05, pauseMs / 1000);
  run(ffmpegPath, ["-y", "-f", "lavfi", "-i", `anullsrc=r=24000:cl=mono:d=${pauseSec}`, pausePath]);
  const lines: string[] = [];
  inputs.forEach((file, i) => {
    lines.push(`file '${file.replaceAll("\\", "/")}'`);
    if (i < inputs.length - 1) lines.push(`file '${pausePath.replaceAll("\\", "/")}'`);
  });
  await writeFile(listPath, `${lines.join("\n")}\n`, "utf8");
  run(ffmpegPath, ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "pcm_s16le", "-ar", "24000", outputPath]);
}

export function loudnessAndSilence(
  ffmpegPath: string,
  wavPath: string,
  normalizedPath: string,
): { integratedLufs?: number; truePeakDb?: number; warnings: string[] } {
  const warnings: string[] = [];
  const loud = run(ffmpegPath, [
    "-y",
    "-i",
    wavPath,
    "-af",
    "loudnorm=I=-14:TP=-1.0:print_format=json",
    "-ar",
    "24000",
    normalizedPath,
  ]);
  const jsonMatch = loud.match(/\{[\s\S]*"input_i"[\s\S]*\}/);
  let integratedLufs: number | undefined;
  let truePeakDb: number | undefined;
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, string>;
    integratedLufs = Number(parsed.output_i ?? parsed.input_i);
    truePeakDb = Number(parsed.output_tp ?? parsed.input_tp);
    if (truePeakDb !== undefined && truePeakDb > -0.1) warnings.push("clipping-or-true-peak");
  }
  const silence = run(ffmpegPath, ["-i", wavPath, "-af", "silencedetect=noise=-40dB:d=1.0", "-f", "null", "-"]);
  const durs = [...silence.matchAll(/silence_duration:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  if (durs.some((d) => d >= 2)) warnings.push("excessive-silence");
  return { integratedLufs, truePeakDb, warnings };
}
