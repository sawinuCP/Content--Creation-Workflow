import type { ScriptVersionV2 } from "@content-workflow/domain-schemas";
import type { FormatConfig, PronunciationBook } from "./config.js";
import { applyPronunciations } from "./config.js";
import { wordCount } from "./guards.js";

export type NarrationPlan = {
  schemaVersion: "1.0";
  scriptVersion: number;
  format: ScriptVersionV2["format"];
  spokenText: string;
  ttsText: string;
  wordCount: number;
  estimatedDurationMs: number;
  estimatedWpm: number;
  pronunciationOverrides: Array<{ surface: string; replacement: string }>;
  disclosures: string[];
};

/**
 * Build a deterministic narration plan. The estimated duration uses the format's
 * midpoint WPM; a measured audition replaces it later in the workflow.
 */
export function buildNarrationPlan(
  script: ScriptVersionV2,
  format: FormatConfig,
  pronunciations: PronunciationBook,
): NarrationPlan {
  const words = wordCount(script.spokenText);
  const targetWpm = (format.wpm.min + format.wpm.max) / 2;
  const estimatedDurationMs = Math.round((words / targetWpm) * 60_000);
  const ttsText = applyPronunciations(script.spokenText, pronunciations);
  const used = pronunciations.overrides.filter((entry) => {
    const escaped = entry.surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(script.spokenText);
  });
  return {
    schemaVersion: "1.0",
    scriptVersion: script.version,
    format: script.format,
    spokenText: script.spokenText,
    ttsText,
    wordCount: words,
    estimatedDurationMs,
    estimatedWpm: Math.round((words / estimatedDurationMs) * 60_000 * 10) / 10,
    pronunciationOverrides: used.map(({ surface, replacement }) => ({ surface, replacement })),
    disclosures: script.disclosures,
  };
}

export function narrationFitsFormat(plan: NarrationPlan, format: FormatConfig): boolean {
  return plan.estimatedDurationMs >= format.minDurationMs && plan.estimatedDurationMs <= format.maxDurationMs;
}
