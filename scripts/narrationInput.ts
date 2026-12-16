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
}

export interface NarrationInput {
  episodeId: string;
  scriptSha256: string;
  /** Kokoro speaking speed; 1 is the engine default. Set by script.narrationSpeed. */
  speed: number;
  sentences: NarrationSentence[];
}

interface ScriptLike {
  episodeId: string;
  narrationSpeed?: number;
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
  return {
    episodeId: script.episodeId,
    speed,
    scriptSha256: spokenTextSha256(script),
    sentences: sentences.map((text) => ({ text, synthText: applyPronunciations(text, overrides) })),
  };
}
