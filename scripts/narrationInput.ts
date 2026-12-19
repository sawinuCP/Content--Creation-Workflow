import { createHash } from "node:crypto";

export interface PronunciationOverride {
  surface: string;
  replacement: string;
}

export interface NarrationSentence {
  /** Original wording: this is what captions show. */
  text: string;
  /** What the TTS engine is given (pronunciation overrides applied). */
  synthText: string;
  /** Kokoro speed for this sentence; tone is a review note, not a TTS emotion control. */
  speed: number;
  pauseAfterMs: number;
  tone?: string;
  blendVoice?: string;
  blendWeight?: number;
  /** Full Kokoro phoneme sequence, not inline [word](/ipa/) markup. */
  phonemes?: string;
}

export interface NarrationInput {
  episodeId: string;
  scriptSha256: string;
  /** Kokoro speaking speed; 1 is the engine default. Set by script.narrationSpeed. */
  speed: number;
  voice: string;
  inputSha256: string;
  sentences: NarrationSentence[];
}

interface ScriptLike {
  episodeId: string;
  narrationSpeed?: number;
  narrationDirection?: { voice?: string; sentences: Array<{ tone?: string; speed?: number; pauseAfterMs?: number; blendVoice?: string; blendWeight?: number; phonemes?: string }> };
  beats: Array<{ id: string; spokenText: string; sentenceIndexes: number[] }>;
}

/** Same rule as scripts/kokoro-segment.py used before: split after . ! ? when a capital or quote follows. */
export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z"'])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replace whole-token surfaces (longest first). Digits and letters next to the surface block a match. */
export function applyPronunciations(text: string, overrides: PronunciationOverride[]): string {
  let out = text;
  for (const o of [...overrides].sort((a, b) => b.surface.length - a.surface.length)) {
    const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(o.surface)}(?![A-Za-z0-9])`, "g");
    out = out.replace(re, o.replacement);
  }
  return out;
}

export function spokenTextOf(script: ScriptLike): string {
  return script.beats.map((b) => b.spokenText).join(" ");
}

export function spokenTextSha256(script: ScriptLike): string {
  return createHash("sha256").update(spokenTextOf(script), "utf8").digest("hex");
}

/** Builds the sentence list the TTS step speaks, and checks that it lines up with each beat's sentenceIndexes. */
export function buildNarrationInput(script: ScriptLike, overrides: PronunciationOverride[]): NarrationInput {
  const sentences = splitSentences(spokenTextOf(script));
  let cursor = 0;
  for (const beat of script.beats) {
    const own = splitSentences(beat.spokenText).length;
    const want = Array.from({ length: own }, (_, i) => cursor + i);
    if (JSON.stringify(want) !== JSON.stringify(beat.sentenceIndexes)) {
      throw new Error(
        `beat "${beat.id}": sentenceIndexes ${JSON.stringify(beat.sentenceIndexes)} do not match the ${own} sentence(s) of its spokenText (expected ${JSON.stringify(want)})`,
      );
    }
    cursor += own;
  }
  if (cursor !== sentences.length) {
    throw new Error(`beats hold ${cursor} sentences but the joined script splits into ${sentences.length}`);
  }
  const speed = script.narrationSpeed ?? 1;
  if (!(speed >= 0.7 && speed <= 1.2)) throw new Error(`narrationSpeed must be between 0.7 and 1.2 (got ${speed})`);
  const direction = script.narrationDirection;
  if (direction && (!Array.isArray(direction.sentences) || direction.sentences.length !== sentences.length)) throw new Error(`narrationDirection needs one entry per sentence (${sentences.length})`);
  const voice = direction?.voice ?? "af_sarah";
  if (!/^[a-z][a-z0-9_]{1,40}$/.test(voice)) throw new Error("narrationDirection.voice must be a Kokoro voice ID");
  const directed = sentences.map((text, index) => {
    const item = direction?.sentences[index];
    const sentenceSpeed = item?.speed ?? speed;
    const pauseAfterMs = item?.pauseAfterMs ?? 360;
    if (!(sentenceSpeed >= 0.7 && sentenceSpeed <= 1.2)) throw new Error(`sentence ${index} speed must be 0.7–1.2`);
    if (!Number.isInteger(pauseAfterMs) || pauseAfterMs < 0 || pauseAfterMs > 1200) throw new Error(`sentence ${index} pauseAfterMs must be an integer 0–1200`);
    if (item?.tone !== undefined && (typeof item.tone !== "string" || item.tone.length > 80)) throw new Error(`sentence ${index} tone must be a short review note`);
    if (item?.blendVoice !== undefined && !/^[a-z][a-z0-9_]{1,40}$/.test(item.blendVoice)) throw new Error(`sentence ${index} blendVoice must be a Kokoro voice ID`);
    if (item?.blendWeight !== undefined && (!item.blendVoice || !(item.blendWeight > 0 && item.blendWeight <= 0.35))) throw new Error(`sentence ${index} blendWeight needs blendVoice and must be >0–0.35`);
    if (item?.blendVoice && item.blendWeight === undefined) throw new Error(`sentence ${index} blendVoice needs blendWeight`);
    if (item?.phonemes !== undefined && (typeof item.phonemes !== "string" || !item.phonemes.trim() || item.phonemes.length > 500 || /\[[^\]]+\]\(\//.test(item.phonemes))) throw new Error(`sentence ${index} phonemes must be a full Kokoro phoneme sequence, not inline markup`);
    return { text, synthText: applyPronunciations(text, overrides), speed: sentenceSpeed, pauseAfterMs, ...(item?.tone ? { tone: item.tone } : {}), ...(item?.blendVoice ? { blendVoice: item.blendVoice, blendWeight: item.blendWeight } : {}), ...(item?.phonemes ? { phonemes: item.phonemes } : {}) };
  });
  const input = {
    episodeId: script.episodeId,
    speed,
    voice,
    scriptSha256: spokenTextSha256(script),
    sentences: directed,
  };
  return { ...input, inputSha256: createHash("sha256").update(JSON.stringify(input)).digest("hex") };
}
