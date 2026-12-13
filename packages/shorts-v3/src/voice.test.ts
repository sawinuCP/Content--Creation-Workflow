import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ScriptVersionV2 } from "@content-workflow/domain-schemas";
import { loadV3Configs, repoRootFromConfigModule, type FormatConfig, type PronunciationBook } from "./config.js";
import { FIXTURE_EPISODES, scriptFor } from "./fixtures.js";
import { buildNarrationPlan, narrationFitsFormat } from "./voice.js";

const repoRoot = path.resolve(repoRootFromConfigModule());

function scriptWith(text: string): ScriptVersionV2 {
  return {
    ...scriptFor(FIXTURE_EPISODES[0]),
    spokenText: text,
    wordCount: text.trim().split(/\s+/).filter(Boolean).length,
  };
}

describe("narration plan", () => {
  it("applies pronunciation overrides and reports the ones it used", () => {
    const pronunciations: PronunciationBook = {
      version: "3.0.0",
      overrides: [
        { surface: "BLS", replacement: "B L S" },
        { surface: "Q3", replacement: "Q three" },
      ],
    };
    const format: FormatConfig = {
      label: "Decoder",
      description: "test",
      minDurationMs: 35_000,
      maxDurationMs: 55_000,
      targetDurationMs: 45_000,
      wpm: { min: 145, max: 180 },
      targetScenes: { min: 5, max: 8 },
      hookMaxWords: 12,
      requiresSourceCard: true,
      chartRequired: true,
    };
    const plan = buildNarrationPlan(scriptWith("The BLS says Q3 was slower."), format, pronunciations);
    expect(plan.ttsText).toContain("B L S");
    expect(plan.ttsText).toContain("Q three");
    expect(plan.pronunciationOverrides.map((o) => o.surface)).toEqual(["BLS", "Q3"]);
    expect(plan.estimatedDurationMs).toBeGreaterThan(0);
    expect(plan.estimatedWpm).toBeCloseTo((plan.wordCount / plan.estimatedDurationMs) * 60_000, 0);
  });

  it("uses the format midpoint WPM for the estimate", () => {
    const pronunciations: PronunciationBook = { version: "3.0.0", overrides: [] };
    const format: FormatConfig = {
      label: "Decoder",
      description: "test",
      minDurationMs: 35_000,
      maxDurationMs: 55_000,
      targetDurationMs: 45_000,
      wpm: { min: 100, max: 200 },
      targetScenes: { min: 5, max: 8 },
      hookMaxWords: 12,
      requiresSourceCard: true,
      chartRequired: true,
    };
    const words = Array.from({ length: 150 }, () => "word").join(" ");
    const plan = buildNarrationPlan(scriptWith(words), format, pronunciations);
    // 150 words at 150 wpm = 60 seconds.
    expect(plan.estimatedDurationMs).toBe(60_000);
    expect(plan.estimatedWpm).toBeCloseTo(150, 0);
  });

  it("flags a plan outside the format duration", async () => {
    const configs = await loadV3Configs(repoRoot);
    const decoder = configs.formats.formats.decoder;
    const tooLong = buildNarrationPlan(
      scriptWith(Array.from({ length: 400 }, () => "word").join(" ")),
      decoder,
      configs.pronunciations,
    );
    expect(narrationFitsFormat(tooLong, decoder)).toBe(false);
  });
});
