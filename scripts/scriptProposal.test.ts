import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildNarrationInput } from "./narrationInput.js";
import { checkProposal, proposalMarkdown, toEpisodeScript, type ScriptProposal } from "./scriptProposal.js";

const fixture = JSON.parse(readFileSync("tests/fixtures/script-proposals/plain-language.json", "utf8")) as ScriptProposal;
const comedy = JSON.parse(readFileSync("tests/fixtures/script-proposals/monday-meeting.json", "utf8")) as ScriptProposal;
const disputed = JSON.parse(readFileSync("tests/fixtures/script-proposals/junior-developers-claim.json", "utf8")) as ScriptProposal;
const copy = () => structuredClone(fixture);

describe("researched script proposals", () => {
  it("validates a sourced review draft and renders separate narration, claims and scene notes", () => {
    const check = checkProposal(fixture);
    expect(check.wordCount).toBe(144);
    expect(check.estimatedDurationSec).toBe(57.7);
    expect(check.sceneCount).toBe(5);
    const review = proposalMarkdown(fixture);
    expect(review).toContain("## Complete narration");
    expect(review).toContain("## Scene-purpose suggestions");
    expect(review).toContain("## Claim notes");
    expect(review).toContain("https://www.cdc.gov/health-literacy/php/develop-materials/plain-language.html");
    expect(review.indexOf("## Complete narration")).toBeLessThan(review.indexOf("## Claim notes"));
  });
  it("handles a fictional comedy without fake citations and a disputed jobs claim with scoped evidence", () => {
    expect(checkProposal(comedy).factualClaimCount).toBe(0);
    expect(proposalMarkdown(comedy)).toContain("observational workplace comedy");
    expect(checkProposal(disputed).factualClaimCount).toBe(1);
    expect(proposalMarkdown(disputed)).toContain("2025–2035 projections");
    expect(disputed.scenes[2]?.claimIds).toContain("c1");
    for (const proposal of [comedy, disputed]) {
      const approved = structuredClone(proposal); approved.status = "APPROVED";
      expect(buildNarrationInput(toEpisodeScript(approved), []).sentences.length).toBeGreaterThan(approved.scenes.length);
    }
  });
  it("requires creator approval and produces Episode D beats that align with local narration sentences", () => {
    expect(() => toEpisodeScript(fixture)).toThrow(/creator approval/);
    const approved = copy(); approved.status = "APPROVED";
    const script = toEpisodeScript(approved);
    expect(script.fixture).toBe(false);
    expect(script.beats.map((beat) => beat.kind)).toEqual(["hook", "story", "fact", "step", "payoff"]);
    expect(buildNarrationInput(script, []).sentences.length).toBeGreaterThan(script.beats.length);
    expect(script.beats.map((beat) => beat.spokenText).join(" ")).toBe(approved.scenes.map((scene) => scene.narration).join(" "));
    expect(script.narrationDirection?.sentences).toHaveLength(buildNarrationInput(script, []).sentences.length);
  });
  it("carries reviewable sentence delivery into executable speed and pause controls", () => {
    const approved = copy(); approved.status = "APPROVED";
    const count = approved.scenes[0]!.narration.split(/(?<=[.!?])\s+(?=[A-Z"'])/).length;
    approved.scenes[0]!.delivery = Array.from({ length: count }, (_, i) => ({ tone: i === 0 ? "curious" : "clear", speed: i === 0 ? 0.85 : 1, pauseAfterMs: i === 0 ? 500 : 180 }));
    const audioInput = buildNarrationInput(toEpisodeScript(approved), []);
    expect(audioInput.sentences[0]).toMatchObject({ tone: "curious", speed: 0.85, pauseAfterMs: 500 });
    approved.scenes[0]!.delivery.pop();
    expect(() => checkProposal(approved)).toThrow(/one entry per sentence/);
  });
  it("rejects unsupported or unmapped factual claims", () => {
    const noSource = copy(); noSource.claims[0]!.sourceIds = [];
    expect(() => checkProposal(noSource)).toThrow(/needs a source/);
    const unknownSource = copy(); unknownSource.claims[0]!.sourceIds = ["invented"];
    expect(() => checkProposal(unknownSource)).toThrow(/unknown source/);
    const orphan = copy(); orphan.scenes[2]!.claimIds = [];
    expect(() => checkProposal(orphan)).toThrow(/not mapped to a scene/);
    const wrongClaim = copy(); wrongClaim.scenes[1]!.claimIds = ["invented"];
    expect(() => checkProposal(wrongClaim)).toThrow(/unknown claim/);
  });
  it("rejects unusable timing, malformed sources and unstable scene boundaries", () => {
    const tooLong = copy(); tooLong.narrationWpm = 100;
    expect(() => checkProposal(tooLong)).toThrow(/estimated narration/);
    const invalidUrl = copy(); invalidUrl.sources[0]!.url = "http://example.com";
    expect(() => checkProposal(invalidUrl)).toThrow(/HTTPS URL/);
    const noPunctuation = copy(); noPunctuation.scenes[1]!.narration = "An unfinished sentence";
    expect(() => checkProposal(noPunctuation)).toThrow(/sentence punctuation/);
    const duplicate = copy(); duplicate.scenes[1]!.id = "hook";
    expect(() => checkProposal(duplicate)).toThrow(/duplicate scene id/);
    const wrongHook = copy(); wrongHook.hook = "A generic opening";
    expect(() => checkProposal(wrongHook)).toThrow(/hook must match/);
  });
});
