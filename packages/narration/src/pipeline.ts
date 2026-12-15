import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  CaptionTrack,
  CaptionWord,
  NarrationChunk,
  NarrationResult,
  PronunciationOverride,
  ScriptVersion,
  VoiceConsent,
} from "@content-workflow/domain-schemas";
import { writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject, recordArtifact, transitionTo } from "@content-workflow/workflow-engine";
import { buildCaptionTrack } from "./captions.js";
import { toSrt } from "./captions.js";
import { concatWavs, loudnessAndSilence, measureWavMs } from "./ffmpeg.js";
import { applyPronunciation, chunkHash, chunkSentences, normalizeSpokenText, validateSpeakable } from "./text.js";
import { alignChunks, synthesizeChunk } from "./workers.js";

export type NarrationConfig = {
  ffmpegPath: string;
  ffprobePath: string;
  pythonPath: string;
  voice?: string;
  speed?: number;
  language?: string;
};

function defaultEngineIds(): { modelId: string; modelVersion: string } {
  if (process.env.CONTENT_WORKFLOW_FORCE_PLACEHOLDER === "1") {
    return { modelId: "placeholder-sine", modelVersion: "0.1.0" };
  }
  if (process.platform === "win32") {
    return { modelId: "windows-sapi", modelVersion: "1.0" };
  }
  return { modelId: "placeholder-sine", modelVersion: "0.1.0" };
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function loadConsent(projectRoot: string): Promise<VoiceConsent | undefined> {
  try {
    return JSON.parse(await readFile(path.join(projectRoot, "narration", "voice-consent.json"), "utf8")) as VoiceConsent;
  } catch {
    return undefined;
  }
}

export function assertClonedVoiceAllowed(voiceKind: "synthetic-catalog" | "cloned", consent?: VoiceConsent): void {
  if (voiceKind !== "cloned") return;
  if (process.env.CONTENT_WORKFLOW_OPENVOICE !== "1") {
    throw new Error("OPENVOICE_DISABLED");
  }
  if (!consent) {
    throw new Error("CLONED_VOICE_REQUIRES_CONSENT");
  }
}

export async function finalizeNarration(
  projectRoot: string,
  cfg: NarrationConfig,
  opts?: { voiceKind?: "synthetic-catalog" | "cloned"; overrides?: PronunciationOverride[] },
): Promise<{ narration: NarrationResult; captions: CaptionTrack }> {
  const record = await loadProject(projectRoot);
  if (record.state !== "SCRIPT_APPROVED" && record.state !== "NARRATION_READY" && record.state !== "CAPTIONS_READY") {
    throw new Error(`Cannot finalize narration from state ${record.state}`);
  }
  const scriptRef = record.currentArtifacts.script;
  if (!scriptRef || scriptRef.stale) throw new Error("Approved script is missing or stale");
  const script = JSON.parse(await readFile(path.join(projectRoot, scriptRef.path), "utf8")) as ScriptVersion;
  const voiceKind = opts?.voiceKind ?? "synthetic-catalog";
  const consent = await loadConsent(projectRoot);
  assertClonedVoiceAllowed(voiceKind, consent);

  const overrides = opts?.overrides ?? script.pronunciationOverrides ?? [];
  const prepared = applyPronunciation(normalizeSpokenText(script.spokenText), overrides);
  validateSpeakable(prepared);
  const voice = cfg.voice ?? "af_heart";
  const speed = cfg.speed ?? 1;
  const language = cfg.language ?? record.language ?? "en";
  let { modelId, modelVersion } = defaultEngineIds();

  const cacheDir = path.join(projectRoot, "narration", "cache");
  await mkdir(cacheDir, { recursive: true });

  let promoted = false;
  const masterRel = "narration/narration.wav";
  const masterAbs = path.join(projectRoot, masterRel);
  const auditionJson = path.join(projectRoot, `narration/audition-v${String(script.version).padStart(3, "0")}.json`);

  const chunksText = chunkSentences(prepared);
  const chunks: NarrationChunk[] = [];
  let cursor = 0;
  const wavs: string[] = [];

  for (let i = 0; i < chunksText.length; i++) {
    const text = chunksText[i];
    const hash = chunkHash(modelId, modelVersion, voice, speed, text);
    const wavRel = `narration/cache/${hash}.wav`;
    const wavAbs = path.join(projectRoot, wavRel);
    const cached = await exists(wavAbs);
    if (!cached) {
      const synth = synthesizeChunk({
        pythonPath: cfg.pythonPath,
        text,
        voice,
        speed,
        outputPath: wavAbs,
        language,
        voiceKind,
        consentPath: consent ? path.join(projectRoot, "narration", "voice-consent.json") : undefined,
        ffmpegPath: cfg.ffmpegPath,
      });
      modelId = String(synth.modelId ?? modelId);
      modelVersion = String(synth.modelVersion ?? modelVersion);
    }
    const durationMs = measureWavMs(cfg.ffprobePath, wavAbs);
    const startMs = cursor;
    const endMs = cursor + durationMs;
    chunks.push({
      id: `chunk-${String(i + 1).padStart(3, "0")}`,
      text,
      hash,
      wavPath: wavRel,
      startMs,
      endMs,
      cached,
    });
    wavs.push(wavAbs);
    cursor = endMs + 150;
  }

  try {
    const audition = JSON.parse(await readFile(auditionJson, "utf8")) as {
      scriptSha256: string;
      wavPath: string;
      engine: string;
    };
    if (audition.scriptSha256 === scriptRef.sha256 && chunksText.length === 1) {
      await copyFile(path.join(projectRoot, audition.wavPath), masterAbs);
      promoted = true;
    }
  } catch {
    promoted = false;
  }

  if (!promoted) {
    await concatWavs(cfg.ffmpegPath, wavs, `${masterAbs}.raw.wav`, 150);
    const stats = loudnessAndSilence(cfg.ffmpegPath, `${masterAbs}.raw.wav`, masterAbs);
    const durationMs = measureWavMs(cfg.ffprobePath, masterAbs);
    const aligned = alignChunks({
      pythonPath: cfg.pythonPath,
      chunks: chunks.map((c) => ({ text: c.text, startMs: c.startMs, endMs: c.endMs })),
      wavPath: masterAbs,
      ffmpegPath: cfg.ffmpegPath,
    });
    const words = (aligned.words as CaptionWord[]) ?? [];
    const captions = buildCaptionTrack(
      words,
      durationMs,
      String(aligned.alignmentEngine ?? "energy-forced-align"),
      String(aligned.alignmentVersion ?? "energy-forced-v1"),
    );
    const narration: NarrationResult = {
      schemaVersion: "1.0",
      audioPath: masterRel,
      sampleRate: 24000,
      durationMs,
      chunks,
      modelId,
      modelVersion,
      voice,
      speed,
      promotedAudition: false,
      voiceKind,
      consentPath: consent ? "narration/voice-consent.json" : undefined,
      integratedLufs: stats.integratedLufs,
      truePeakDb: stats.truePeakDb,
      silenceWarnings: stats.warnings,
    };
    await persistNarration(projectRoot, record.state, narration, captions, overrides, script, scriptRef.path);
    return { narration, captions };
  }

  const durationMs = measureWavMs(cfg.ffprobePath, masterAbs);
  const aligned = alignChunks({
    pythonPath: cfg.pythonPath,
    chunks: chunks.map((c) => ({ text: c.text, startMs: c.startMs, endMs: Math.min(c.endMs, durationMs) })),
    wavPath: masterAbs,
    ffmpegPath: cfg.ffmpegPath,
  });
  const captions = buildCaptionTrack(
    (aligned.words as CaptionWord[]) ?? [],
    durationMs,
    String(aligned.alignmentEngine),
    String(aligned.alignmentVersion),
  );
  const narration: NarrationResult = {
    schemaVersion: "1.0",
    audioPath: masterRel,
    sampleRate: 24000,
    durationMs,
    chunks,
    modelId,
    modelVersion,
    voice,
    speed,
    promotedAudition: true,
    voiceKind,
    silenceWarnings: [],
  };
  await persistNarration(projectRoot, record.state, narration, captions, overrides, script, scriptRef.path);
  return { narration, captions };
}

async function persistNarration(
  projectRoot: string,
  state: string,
  narration: NarrationResult,
  captions: CaptionTrack,
  overrides: PronunciationOverride[],
  script: ScriptVersion,
  scriptPath: string,
): Promise<void> {
  const capRel = "captions/captions.json";
  const srtRel = "captions/captions.srt";
  const narRel = "narration/narration.json";
  const json = `${JSON.stringify(narration, null, 2)}\n`;
  const capJson = `${JSON.stringify(captions, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, narRel), json);
  await writeFileAtomic(path.join(projectRoot, capRel), capJson);
  await writeFile(path.join(projectRoot, srtRel), toSrt(captions.pages), "utf8");
  if (overrides.length) {
    script.pronunciationOverrides = overrides;
    const scriptJson = `${JSON.stringify(script, null, 2)}\n`;
    await writeFileAtomic(path.join(projectRoot, scriptPath), scriptJson);
  }
  await recordArtifact(projectRoot, "narration", narRel, 1, json);
  if (state === "SCRIPT_APPROVED") await transitionTo(projectRoot, "NARRATION_READY");
  await recordArtifact(projectRoot, "captions", capRel, 1, capJson);
  const after = await loadProject(projectRoot);
  if (after.state === "NARRATION_READY") await transitionTo(projectRoot, "CAPTIONS_READY");
}

export async function saveCaptionEdits(projectRoot: string, words: CaptionWord[]): Promise<CaptionTrack> {
  const record = await loadProject(projectRoot);
  const nar = JSON.parse(await readFile(path.join(projectRoot, "narration", "narration.json"), "utf8")) as NarrationResult;
  const track = buildCaptionTrack(words, nar.durationMs, "human-corrected", "1.0");
  const capJson = `${JSON.stringify(track, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, "captions", "captions.json"), capJson);
  await writeFile(path.join(projectRoot, "captions", "captions.srt"), toSrt(track.pages), "utf8");
  await recordArtifact(projectRoot, "captions", "captions/captions.json", (record.currentArtifacts.captions?.version ?? 1) + 1, capJson);
  return track;
}
