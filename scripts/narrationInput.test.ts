import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { applyPronunciations, buildNarrationInput, splitSentences, spokenTextSha256 } from "./narrationInput";
import { episodeDirFromArgv, finalVideoName } from "./episodeArgs";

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
