import { spawnSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { AuditionRecord, CreativeBrief, PronunciationOverride, ScriptVersion } from "@content-workflow/domain-schemas";
import { writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { synthesizeChunk } from "@content-workflow/narration";
import { loadProject, recordArtifact } from "@content-workflow/workflow-engine";

const WPM = 150;

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateDurationMs(text: string, wpm = WPM): number {
  const words = wordCount(text);
  return Math.max(1000, Math.round((words / wpm) * 60_000));
}

export function pronunciationCandidates(text: string): PronunciationOverride[] {
  const found = new Set<string>();
  const acronyms = text.match(/\b[A-Z]{2,}\b/g) ?? [];
  const names = text.match(/\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)+\b/g) ?? [];
  const numbers = text.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [];
  for (const token of [...acronyms, ...names, ...numbers]) found.add(token);
  return [...found].map((surface) => ({ surface, replacement: surface, note: "review" }));
}

function run(cmd: string, args: string[]): string {
  const result = spawnSync(cmd, args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`${cmd} failed: ${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

export function measureWavMs(ffprobePath: string, wavPath: string): number {
  const out = run(ffprobePath, ["-v", "error", "-show_entries", "format=duration", "-of", "json", wavPath]);
  const duration = Number(JSON.parse(out).format?.duration ?? 0);
  return Math.round(duration * 1000);
}

export async function createPlaceholderWav(ffmpegPath: string, wavPath: string, durationMs: number): Promise<void> {
  const seconds = Math.max(0.2, durationMs / 1000);
  run(ffmpegPath, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=220:duration=${seconds}`,
    "-ar",
    "24000",
    "-ac",
    "1",
    wavPath,
  ]);
}

export async function produceAudition(
  projectRoot: string,
  cfg: { ffmpegPath: string; ffprobePath: string; pythonPath?: string },
): Promise<AuditionRecord> {
  const record = await loadProject(projectRoot);
  const scriptRef = record.currentArtifacts.script;
  if (!scriptRef) throw new Error("No script to audition");
  const script = JSON.parse(await readFile(path.join(projectRoot, scriptRef.path), "utf8")) as ScriptVersion;
  const estimated = estimateDurationMs(script.spokenText);
  const version = script.version;
  const wavRel = `narration/audition-v${String(version).padStart(3, "0")}.wav`;
  const jsonRel = `narration/audition-v${String(version).padStart(3, "0")}.json`;
  const wavAbs = path.join(projectRoot, wavRel);
  await mkdir(path.dirname(wavAbs), { recursive: true });
  let engine: AuditionRecord["engine"] = "ffmpeg-placeholder";
  if (process.env.CONTENT_WORKFLOW_FORCE_PLACEHOLDER === "1") {
    await createPlaceholderWav(cfg.ffmpegPath, wavAbs, estimated);
  } else {
    try {
      const synth = synthesizeChunk({
        pythonPath: cfg.pythonPath ?? "python",
        text: script.spokenText,
        voice: "af_heart",
        speed: 1,
        outputPath: wavAbs,
        language: record.language ?? "en",
        ffmpegPath: cfg.ffmpegPath,
      });
      const raw = String(synth.engine ?? synth.modelId ?? "ffmpeg-placeholder");
      engine = raw.includes("kokoro") ? "kokoro" : raw.includes("sapi") ? "windows-sapi" : "ffmpeg-placeholder";
    } catch {
      await createPlaceholderWav(cfg.ffmpegPath, wavAbs, estimated);
      engine = "ffmpeg-placeholder";
    }
  }
  const durationMs = measureWavMs(cfg.ffprobePath, wavAbs);
  const audition: AuditionRecord = {
    schemaVersion: "1.0",
    scriptPath: scriptRef.path,
    scriptSha256: scriptRef.sha256,
    wavPath: wavRel,
    engine,
    durationMs,
    wordCount: wordCount(script.spokenText),
    wpm: WPM,
    pronunciationCandidates: pronunciationCandidates(script.spokenText),
  };
  await writeJsonAtomic(path.join(projectRoot, jsonRel), audition);
  script.estimatedDurationMs = estimated;
  script.measuredAuditionMs = durationMs;
  const json = `${JSON.stringify(script, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, scriptRef.path), json);
  await recordArtifact(projectRoot, "script", scriptRef.path, script.version, json);
  return audition;
}

export async function loadBrief(projectRoot: string): Promise<CreativeBrief | undefined> {
  const record = await loadProject(projectRoot);
  const ref = record.currentArtifacts.brief;
  if (!ref) return undefined;
  return JSON.parse(await readFile(path.join(projectRoot, ref.path), "utf8")) as CreativeBrief;
}
