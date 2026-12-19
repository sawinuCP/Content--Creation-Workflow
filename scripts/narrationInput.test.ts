import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { applyPronunciations, buildNarrationInput, splitSentences, spokenTextSha256 } from "./narrationInput";
import { episodeDirFromArgv, finalVideoName, finalVideoPath } from "./episodeArgs";

const overrides = [
  { surface: "LLM", replacement: "L L M" },
  { surface: "Q1", replacement: "Q one" },
];

describe("pronunciations", () => {
  test("replaces whole tokens only", () => {
    expect(applyPronunciations("The LLM did Q1 work. LLMs vary.", overrides)).toBe("The L L M did Q one work. LLMs vary.");
  });
});

describe("shipped pronunciation book", () => {
  const book = JSON.parse(readFileSync("config/pronunciations.json", "utf8")).overrides;
  test.each([
    ["Your 401(k) lost value.", "Your four oh one k lost value."],
    ["A RIF hit the team.", "A R I F hit the team."],
    ["The WARN Act needs notice.", "The warn act needs notice."],
    ["Layoffs rose YoY.", "Layoffs rose year over year."],
    ["The BLS said so.", "The B L S said so."],
    ["Riffs are not RIFs.", "Riffs are not RIFs."],
  ])("%s", (input, expected) => {
    expect(applyPronunciations(input, book)).toBe(expected);
  });
});

describe("narration input", () => {
  test("the Episode D fixture lines up with its beats", () => {
    const script = JSON.parse(readFileSync("tests/fixtures/episode-d/script.json", "utf8"));
    const input = buildNarrationInput(script, overrides);
    expect(input.sentences.length).toBe(splitSentences(script.beats.map((b: { spokenText: string }) => b.spokenText).join(" ")).length);
    expect(input.scriptSha256).toBe(spokenTextSha256(script));
  });
  test("captions keep the original wording while TTS gets the override", () => {
    const script = { episodeId: "t", beats: [{ id: "a", spokenText: "The LLM wrote it.", sentenceIndexes: [0] }] };
    const s = buildNarrationInput(script, overrides).sentences[0];
    expect(s.text).toBe("The LLM wrote it.");
    expect(s.synthText).toBe("The L L M wrote it.");
  });
  test("wrong sentenceIndexes fail loudly", () => {
    const script = { episodeId: "t", beats: [{ id: "a", spokenText: "One. Two.", sentenceIndexes: [0] }] };
    expect(() => buildNarrationInput(script, overrides)).toThrow(/sentenceIndexes/);
  });
  test("changing the spoken text changes the hash", () => {
    const a = { episodeId: "t", beats: [{ id: "a", spokenText: "One.", sentenceIndexes: [0] }] };
    const b = { episodeId: "t", beats: [{ id: "a", spokenText: "Two.", sentenceIndexes: [0] }] };
    expect(spokenTextSha256(a)).not.toBe(spokenTextSha256(b));
  });
  test("sentence delivery changes the synthesis input without changing the approved words", () => {
    const base = { episodeId: "t", beats: [{ id: "a", spokenText: "Wait. Look again.", sentenceIndexes: [0, 1] }] };
    const normal = buildNarrationInput(base, []);
    const directed = buildNarrationInput({ ...base, narrationDirection: { voice: "af_sarah", sentences: [{ tone: "curious", speed: 0.85, pauseAfterMs: 500 }, { tone: "clear", speed: 1, pauseAfterMs: 180 }] } }, []);
    expect(directed.sentences.map((sentence) => sentence.text)).toEqual(normal.sentences.map((sentence) => sentence.text));
    expect(directed.sentences[0]).toMatchObject({ speed: 0.85, pauseAfterMs: 500, tone: "curious" });
    expect(directed.inputSha256).not.toBe(normal.inputSha256);
    expect(directed.scriptSha256).toBe(normal.scriptSha256);
  });
  test("rejects unsupported delivery structure", () => {
    const base = { episodeId: "t", beats: [{ id: "a", spokenText: "One. Two.", sentenceIndexes: [0, 1] }] };
    expect(() => buildNarrationInput({ ...base, narrationDirection: { sentences: [{ speed: 1 }] } }, [])).toThrow(/one entry per sentence/);
    expect(() => buildNarrationInput({ ...base, narrationDirection: { sentences: [{ speed: 1.8 }, {}] } }, [])).toThrow(/speed/);
  });
  test("voice blending and full phonemes affect synthesis input only", () => {
    const base = { episodeId: "t", beats: [{ id: "a", spokenText: "Look again.", sentenceIndexes: [0] }] };
    const normal = buildNarrationInput(base, []);
    const directed = buildNarrationInput({ ...base, narrationDirection: { voice: "af_sarah", sentences: [{ blendVoice: "af_aoede", blendWeight: 0.2, phonemes: "lʊk əɡˈɛn." }] } }, []);
    expect(directed.sentences[0]).toMatchObject({ text: "Look again.", blendVoice: "af_aoede", blendWeight: 0.2, phonemes: "lʊk əɡˈɛn." });
    expect(directed.scriptSha256).toBe(normal.scriptSha256);
    expect(directed.inputSha256).not.toBe(normal.inputSha256);
    expect(() => buildNarrationInput({ ...base, narrationDirection: { sentences: [{ blendVoice: "af_aoede", blendWeight: 0.5 }] } }, [])).toThrow(/blendWeight/);
    expect(() => buildNarrationInput({ ...base, narrationDirection: { sentences: [{ phonemes: "[Look](/lʊk/)" }] } }, [])).toThrow(/full Kokoro phoneme/);
  });
});

describe("episode args", () => {
  test("default, explicit and missing value", () => {
    expect(episodeDirFromArgv([], "/r")).toMatch(/episode-d$/);
    expect(episodeDirFromArgv(["--episode", "x/y"], "/r")).toMatch(/x[\\/]y$/);
    expect(() => episodeDirFromArgv(["--episode"], "/r")).toThrow();
  });
  test("video names", () => {
    expect(finalVideoName("episode-d-fixture", "paper-office")).toBe("final-episode-d.mp4");
    expect(finalVideoName("ep-9", "evidence-navy")).toBe("final-ep-9-evidence-navy.mp4");
  });
  test("final video stays in its safe project folder", () => {
    expect(finalVideoPath("/repo", "topic-1", "paper-office")).toMatch(/[\\/]videos[\\/]topic-1[\\/]final-topic-1\.mp4$/);
    expect(() => finalVideoPath("/repo", "../escape", "paper-office")).toThrow(/safe folder/);
  });
});

import { buildNarrationInput as _build } from "./narrationInput";
import { describe as _d, expect as _e, test as _t } from "vitest";
_d("narrationSpeed", () => {
  const base = { episodeId: "x", beats: [{ id: "a", spokenText: "Hello there.", sentenceIndexes: [0] }] };
  _t("defaults to 1 and carries a script value", () => {
    _e(_build(base, []).speed).toBe(1);
    _e(_build({ ...base, narrationSpeed: 0.8 }, []).speed).toBe(0.8);
  });
  _t("rejects speeds outside 0.7-1.2", () => {
    _e(() => _build({ ...base, narrationSpeed: 0.5 }, [])).toThrow(/narrationSpeed/);
  });
});
