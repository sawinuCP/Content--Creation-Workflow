/**
 * Word timing without a TTS model: sentence-level exact synthesis plus a
 * character/syllable heuristic refined by local energy minima.
 *
 * The method is recorded as "sentence-exact+heuristic-words" in timing.json.
 */

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
  sentenceIndex: number;
}

export interface SentenceTiming {
  sentenceIndex: number;
  text: string;
  startSec: number;
  endSec: number;
}

export interface TimingOptions {
  gapMs?: number;
  /** Optional pause after each sentence; the final value is ignored. */
  gapMsBySentence?: number[];
}

const DIGITS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
] as const;

const TEENS = [
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
] as const;

/** Split prose into sentences on terminal punctuation followed by a capital. */
export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z"“'])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function belowThousand(n: number): string {
  if (n < 10) return DIGITS[n];
  if (n < 20) return TEENS[n - 10];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rest = n % 10;
    return rest === 0 ? TENS[tens] : `${TENS[tens]}-${DIGITS[rest]}`;
  }
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return rest === 0 ? `${DIGITS[hundreds]} hundred` : `${DIGITS[hundreds]} hundred ${belowThousand(rest)}`;
}

/** Integer to US English words for 0..999,999. */
export function numberToWords(value: number): string {
  const n = Math.trunc(Math.abs(value));
  if (n === 0) return "zero";
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (thousands > 0) parts.push(`${belowThousand(thousands)} thousand`);
  if (rest > 0) parts.push(belowThousand(rest));
  return (value < 0 ? "minus " : "") + parts.join(" ");
}

export interface PronunciationOverride {
  surface: string;
  replacement: string;
}

/**
 * Convert numbers and configured overrides to the spoken form.
 * Examples: "5.6%" -> "five point six percent"; "21,000" -> "twenty-one thousand";
 * "BLS" -> "B L S" when that override is configured.
 */
export function spokenForm(text: string, overrides: PronunciationOverride[] = []): string {
  let out = text;
  // Whole-token match that also works for surfaces ending in a symbol, such as "401(k)"; longest surface first.
  for (const override of [...overrides].sort((a, b) => b.surface.length - a.surface.length)) {
    const escaped = override.surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "g"), override.replacement);
  }
  out = out.replace(/\d[\d,]*(?:\.\d+)?%?/g, (match) => {
    const percent = match.endsWith("%");
    const numeric = match.replace(/[%,]/g, "");
    const [whole, fraction] = numeric.split(".");
    const spokenWhole = numberToWords(Number(whole));
    const spokenFraction = fraction ? ` point ${[...fraction].map((d) => DIGITS[Number(d)]).join(" ")}` : "";
    return spokenWhole + spokenFraction + (percent ? " percent" : "");
  });
  return out;
}

/** Vowel-group syllable estimate, with the common silent final "e" rule. */
export function estimateSyllables(word: string): number {
  const letters = word.toLowerCase().replace(/[^a-z']/g, "");
  if (!letters) return 1;
  let groups = letters.match(/[aeiouy]+/g)?.length ?? 1;
  if (letters.endsWith("e") && !letters.endsWith("le") && groups > 1) groups -= 1;
  return Math.max(1, groups);
}

/** Words as they appear in the timing file: punctuation stripped, apostrophes kept. */
export function wordsOf(sentence: string): string[] {
  return sentence
    .split(/\s+/)
    .map((word) => word.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, ""))
    .filter((word) => word.length > 0);
}

/**
 * Distribute a sentence's exact duration over its words using character count
 * plus a syllable estimate. Always returns end - start = sentence duration.
 */
export function distributeWords(
  sentence: string,
  startSec: number,
  endSec: number,
  sentenceIndex = 0,
): WordTiming[] {
  const words = wordsOf(sentence);
  const duration = Math.max(0, endSec - startSec);
  if (words.length === 0) return [];
  const weights = words.map((word) => Math.max(1, word.length) + estimateSyllables(word) * 1.2);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const timings: WordTiming[] = [];
  let cursor = startSec;
  for (let i = 0; i < words.length; i += 1) {
    const isLast = i === words.length - 1;
    const share = (weights[i] / total) * duration;
    const wordEnd = isLast ? endSec : cursor + share;
    timings.push({ word: words[i], startSec: cursor, endSec: wordEnd, sentenceIndex });
    cursor = wordEnd;
  }
  return timings;
}

/** Build sentence timings from exact per-sentence durations and measured/selected gaps. */
export function buildSentenceTimings(
  sentences: string[],
  durationsSec: number[],
  options: TimingOptions = {},
): { sentences: SentenceTiming[]; words: WordTiming[]; durationSec: number } {
  if (sentences.length !== durationsSec.length) {
    throw new Error("sentence and duration counts differ");
  }
  if (options.gapMsBySentence && options.gapMsBySentence.length !== sentences.length) throw new Error("gap count differs from sentence count");
  const gap = (options.gapMs ?? 180) / 1000;
  const out: SentenceTiming[] = [];
  const words: WordTiming[] = [];
  let cursor = 0;
  for (let i = 0; i < sentences.length; i += 1) {
    const startSec = cursor;
    const endSec = startSec + durationsSec[i];
    out.push({ sentenceIndex: i, text: sentences[i], startSec, endSec });
    words.push(...distributeWords(sentences[i], startSec, endSec, i));
    const gapAfter = options.gapMsBySentence ? options.gapMsBySentence[i] / 1000 : gap;
    if (!Number.isFinite(gapAfter) || gapAfter < 0 || gapAfter > 1.2) throw new Error(`invalid gap after sentence ${i}`);
    cursor = endSec + (i < sentences.length - 1 ? gapAfter : 0);
  }
  return { sentences: out, words, durationSec: cursor };
}

/** Short-time RMS envelope (windowSec, hopSec) for boundary refinement. */
export function energyEnvelope(
  samples: Float32Array,
  sampleRate: number,
  windowSec = 0.025,
  hopSec = 0.005,
): { values: Float32Array; hopSec: number } {
  const window = Math.max(1, Math.round(windowSec * sampleRate));
  const hop = Math.max(1, Math.round(hopSec * sampleRate));
  const count = Math.max(0, Math.floor((samples.length - window) / hop) + 1);
  const values = new Float32Array(count);
  for (let frame = 0; frame < count; frame += 1) {
    const start = frame * hop;
    let sum = 0;
    for (let i = start; i < start + window; i += 1) {
      const v = samples[i];
      sum += v * v;
    }
    values[frame] = Math.sqrt(sum / window);
  }
  return { values, hopSec: hop / sampleRate };
}

/**
 * Snap each word boundary that stays inside one sentence to the local energy
 * minimum within ±60 ms. Sentence boundaries are exact and never moved.
 */
export function refineWordBoundaries(
  words: WordTiming[],
  envelope: { values: Float32Array; hopSec: number },
  searchSec = 0.06,
): WordTiming[] {
  const refined = words.map((word) => ({ ...word }));
  for (let i = 0; i < refined.length - 1; i += 1) {
    const current = refined[i];
    const next = refined[i + 1];
    if (current.sentenceIndex !== next.sentenceIndex) continue;
    if (next.endSec <= next.startSec) continue;
    const boundary = current.endSec;
    const radius = Math.max(1, Math.round(searchSec / envelope.hopSec));
    const center = Math.round(boundary / envelope.hopSec);
    let bestIndex = center;
    let bestValue = Number.POSITIVE_INFINITY;
    const from = Math.max(1, center - radius);
    const to = Math.min(envelope.values.length - 1, center + radius);
    for (let frame = from; frame <= to; frame += 1) {
      if (envelope.values[frame] < bestValue) {
        bestValue = envelope.values[frame];
        bestIndex = frame;
      }
    }
    const snapped = bestIndex * envelope.hopSec;
    const min = current.startSec + 0.03;
    const max = next.endSec - 0.03;
    const value = Math.min(max, Math.max(min, snapped));
    current.endSec = value;
    next.startSec = value;
  }
  return refined;
}

/**
 * Mean and max absolute onset error for the 10 plosive words.
 *
 * Expected onset is the shipped word start. Detected onset is the steepest
 * 20 ms energy rise within +/-80 ms of it, reported at the middle of the rise.
 * A tight window keeps the detector from latching onto a neighbouring word.
 */
export interface OnsetError {
  word: string;
  expectedStartSec: number;
  detectedOnsetSec: number | null;
  errorMs: number | null;
}

export function detectOnsetErrors(
  words: WordTiming[],
  envelope: { values: Float32Array; hopSec: number },
  candidates: string[],
  maxWords = 10,
): OnsetError[] {
  const wanted = new Set(candidates.map((word) => word.toLowerCase()));
  const floor = (() => {
    const sorted = [...envelope.values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.2)] ?? 0;
  })();
  const smoothed = new Float32Array(envelope.values.length);
  let globalMax = 0;
  for (let i = 0; i < smoothed.length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(smoothed.length - 1, i + 2); j += 1) {
      sum += envelope.values[j];
      count += 1;
    }
    smoothed[i] = sum / count;
    if (smoothed[i] > globalMax) globalMax = smoothed[i];
  }
  // A window must contain real speech energy, not just noise, to yield an onset.
  const validityThreshold = Math.max(floor * 4, globalMax * 0.01);
  const results: OnsetError[] = [];
  for (const word of words) {
    if (results.length >= maxWords) break;
    if (!wanted.has(word.word.toLowerCase())) continue;
    const center = Math.round(word.startSec / envelope.hopSec);
    const radius = Math.round(0.08 / envelope.hopSec);
    const from = Math.max(1, center - radius);
    const to = Math.min(smoothed.length - 5, center + radius);
    let bestRise = Number.NEGATIVE_INFINITY;
    let bestFrame = -1;
    let localMax = 0;
    for (let frame = from; frame <= to; frame += 1) {
      if (smoothed[frame] > localMax) localMax = smoothed[frame];
      const rise = smoothed[frame + 4] - smoothed[frame];
      if (rise > bestRise) {
        bestRise = rise;
        bestFrame = frame;
      }
    }
    const detected =
      bestFrame >= 0 && localMax >= validityThreshold ? (bestFrame + 2) * envelope.hopSec : null;
    results.push({
      word: word.word,
      expectedStartSec: word.startSec,
      detectedOnsetSec: detected,
      errorMs: detected === null ? null : Math.abs(detected - word.startSec) * 1000,
    });
  }
  return results;
}

export function summarizeOnsetErrors(errors: OnsetError[]): { meanMs?: number; maxMs?: number; n: number } {
  const values = errors.map((error) => error.errorMs).filter((v): v is number => v !== null);
  if (values.length === 0) return { n: 0 };
  return {
    meanMs: values.reduce((sum, value) => sum + value, 0) / values.length,
    maxMs: Math.max(...values),
    n: values.length,
  };
}

export default {
  splitSentences,
  numberToWords,
  spokenForm,
  estimateSyllables,
  wordsOf,
  distributeWords,
  buildSentenceTimings,
  energyEnvelope,
  refineWordBoundaries,
  detectOnsetErrors,
  summarizeOnsetErrors,
};
