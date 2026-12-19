import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildSentenceTimings,
  detectOnsetErrors,
  distributeWords,
  energyEnvelope,
  estimateSyllables,
  numberToWords,
  refineWordBoundaries,
  splitSentences,
  spokenForm,
  summarizeOnsetErrors,
} from "./timing.js";

describe("timing", () => {
  it("splits prose into sentences without breaking decimals or abbreviations", () => {
    const sentences = splitSentences(
      "Employers attributed 21,000 cuts to AI. Sounds like robots winning. But layoffs dropped 41 percent from a year ago. So what gives?",
    );
    expect(sentences).toHaveLength(4);
    expect(sentences[0]).toContain("AI.");
    expect(sentences[1]).toBe("Sounds like robots winning.");
    expect(sentences[3]).toBe("So what gives?");
  });

  it("makes sentence timings that sum to the total duration plus gaps", () => {
    const { sentences, words, durationSec } = buildSentenceTimings(
      ["Employers attributed almost twenty-one thousand.", "Sounds like the robots are winning."],
      [1.5, 2.0],
      { gapMs: 180 },
    );
    expect(sentences[0].startSec).toBeCloseTo(0, 6);
    expect(sentences[0].endSec).toBeCloseTo(1.5, 6);
    expect(sentences[1].startSec).toBeCloseTo(1.68, 6);
    expect(durationSec).toBeCloseTo(3.68, 6);
    expect(Math.abs(sentences[1].endSec - durationSec)).toBeLessThan(0.05);
    expect(words[0].startSec).toBeCloseTo(0, 6);
    expect(words.at(-1)!.endSec).toBeCloseTo(3.68, 6);
  });
  it("places a directed pause at the exact next-sentence boundary", () => {
    const timing = buildSentenceTimings(["Wait.", "Look again."], [0.5, 1], { gapMsBySentence: [600, 180] });
    expect(timing.sentences[1].startSec).toBeCloseTo(1.1, 6);
    expect(timing.durationSec).toBeCloseTo(2.1, 6);
  });

  it("keeps word times monotonic, non-overlapping and inside their sentence", () => {
    const { sentences, words } = buildSentenceTimings(
      ["Employers attributed almost twenty-one thousand job cuts.", "So what gives?"],
      [2.2, 1.1],
    );
    for (let i = 1; i < words.length; i += 1) {
      expect(words[i].startSec).toBeGreaterThanOrEqual(words[i - 1].endSec - 1e-9);
    }
    for (const sentence of sentences) {
      const inSentence = words.filter((word) => word.sentenceIndex === sentence.sentenceIndex);
      expect(inSentence[0].startSec).toBeCloseTo(sentence.startSec, 6);
      expect(inSentence.at(-1)!.endSec).toBeCloseTo(sentence.endSec, 6);
    }
  });

  it("does not crash on unknown characters or empty input", () => {
    expect(distributeWords("你好 🌟 ok", 0, 2)).toHaveLength(1);
    expect(distributeWords("", 0, 2)).toEqual([]);
    expect(splitSentences("   ")).toEqual([]);
    expect(estimateSyllables("rhythm")).toBeGreaterThan(0);
    expect(numberToWords(0)).toBe("zero");
  });

  it("uses the spoken form for numbers and configured overrides", () => {
    expect(spokenForm("5.6%")).toBe("five point six percent");
    expect(spokenForm("21,000 job cuts")).toBe("twenty-one thousand job cuts");
    expect(spokenForm("41 percent")).toBe("forty-one percent");
    expect(spokenForm("BLS data", [{ surface: "BLS", replacement: "B L S" }])).toBe("B L S data");
  });

  it("applies every override in config/pronunciations.json", async () => {
    const config = JSON.parse(
      await readFile(path.join(process.cwd(), "config", "pronunciations.json"), "utf8"),
    ) as { overrides: { surface: string; replacement: string }[] };
    expect(config.overrides.length).toBeGreaterThan(0);
    for (const override of config.overrides) {
      expect(spokenForm(`the ${override.surface} value`, config.overrides)).toBe(
        `the ${override.replacement} value`,
      );
    }
  });

  it("snaps internal word boundaries to the nearest energy minimum", () => {
    const sampleRate = 1000;
    const samples = new Float32Array(sampleRate * 2);
    for (let i = 0; i < samples.length; i += 1) {
      const t = i / sampleRate;
      // Two loud blocks with a quiet dip at 1.0 s.
      samples[i] = Math.abs(t - 1.0) < 0.02 ? 0.01 : t < 1.0 || t > 1.02 ? 0.5 : 0.2;
    }
    const envelope = energyEnvelope(samples, sampleRate, 0.02, 0.005);
    const words = [
      { word: "a", startSec: 0, endSec: 0.97, sentenceIndex: 0 },
      { word: "b", startSec: 0.97, endSec: 2, sentenceIndex: 0 },
    ];
    const refined = refineWordBoundaries(words, envelope);
    expect(Math.abs(refined[0].endSec - 1.0)).toBeLessThanOrEqual(0.021);
    expect(refined[1].startSec).toBeCloseTo(refined[0].endSec, 9);
  });

  it("reports onset errors for plosive candidate words", () => {
    const envelope = {
      values: Float32Array.from({ length: 400 }, (_, i) => (i > 100 && i < 200 ? 0.5 : 0.01)),
      hopSec: 0.005,
    };
    const words = [{ word: "But", startSec: 0.52, endSec: 0.7, sentenceIndex: 0 }];
    const errors = detectOnsetErrors(words, envelope, ["But"]);
    expect(errors).toHaveLength(1);
    expect(errors[0].detectedOnsetSec).not.toBeNull();
    expect(summarizeOnsetErrors(errors).n).toBe(1);
  });
});
