import { describe, expect, it } from "vitest";
import { planMockIdea, topicFamily } from "./mockIdea.js";
import { validateScript, validateStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { buildNarrationInput, splitSentences } from "./narrationInput.js";
import { buildEpisodeSpec, type TimingData } from "../packages/composition-templates/src/kit/episode.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";
import { runSpecChecks } from "./frameChecks.js";
import { readFileSync } from "node:fs";
import path from "node:path";

const ideas = JSON.parse(readFileSync(path.join(process.cwd(), "tests", "benchmark-ideas.json"), "utf8")) as string[];

describe("mock idea planner", () => {
  it("accepts thirty distinct priority and general topics as editable fixture plans", () => {
    const ids = new Set<string>();
    for (const idea of ideas) {
      const { script, storyboard, claims } = planMockIdea(idea);
      validateScript(script);
      validateStoryboard(storyboard);
      expect(buildNarrationInput(script, []).sentences.length).toBeGreaterThanOrEqual(6);
      expect(script.beats.length).toBe(storyboard.scenes.length);
      if (["compare", "myth", "evidence"].includes(planMockIdea(idea).structure)) expect(storyboard.scenes[3].components[0].type).toBe("ComparisonStage");
      expect(script.fixture).toBe(true);
      expect(claims.fixture).toBe(true);
      ids.add(script.episodeId);
    }
    expect(ids.size).toBe(30);
    expect(ideas.map(topicFamily)).toContain("general");
    expect(ideas.map(topicFamily)).toContain("layoffs");
    expect(ideas.map(topicFamily)).toContain("ai");
  });

  it("uses several different visual structures, not one six-scene pattern", () => {
    const signatures = new Map<string, number>();
    const structures = new Set<string>();
    const themes = new Set<string>();
    for (const idea of ideas) {
      const plan = planMockIdea(idea);
      structures.add(plan.structure);
      themes.add(plan.storyboard.themePreference);
      const sig = plan.storyboard.scenes.map((sc) => `${sc.layout}:${sc.components.map((c) => c.type).join("+")}`).join("|");
      signatures.set(sig, (signatures.get(sig) ?? 0) + 1);
    }
    expect(structures.size).toBeGreaterThanOrEqual(5);
    expect(themes.size).toBeGreaterThanOrEqual(4);
    expect(Math.max(...signatures.values())).toBeLessThanOrEqual(10);
  });

  it("every structure ends on a call-to-action and stays free of money and percent figures", () => {
    for (const idea of ideas) {
      const { storyboard } = planMockIdea(idea);
      expect(storyboard.scenes.at(-1)!.components.some((c) => c.type === "CtaQuestion")).toBe(true);
      expect(JSON.stringify(storyboard.scenes)).not.toMatch(/[%$]/);
    }
  });

  it("every mock plan passes layout, caption, stability and motion-budget checks with estimated timing", () => {
    for (const idea of ideas) {
      const { script, storyboard } = planMockIdea(idea);
      const words: TimingData["words"] = [];
      const sentences: TimingData["sentences"] = [];
      let t = 0;
      let si = 0;
      for (const beat of script.beats) {
        for (const text of splitSentences(beat.spokenText)) {
          const start = t;
          for (const w of text.split(/\s+/)) { words.push({ word: w, startSec: t, endSec: t + 0.36, sentenceIndex: si }); t += 0.36; }
          sentences.push({ index: si, text, startSec: start, endSec: t, seconds: t - start } as never);
          si += 1;
          t += 0.18;
        }
      }
      const timing = { episodeId: script.episodeId, durationSec: t - 0.18 + 1.2, tailSec: 1.2, sentences, words } as unknown as TimingData;
      const theme = JSON.parse(readFileSync(path.join(process.cwd(), "config", "themes", `${storyboard.themePreference}.json`), "utf8")) as KitTheme;
      const spec = buildEpisodeSpec(script, storyboard, timing, theme);
      const failed = runSpecChecks(spec, (x) => x.length * 44 * 0.6).filter((r) => !r.pass);
      expect(failed.map((r) => `${idea}: ${r.name}: ${r.details.join("; ")}`)).toEqual([]);
    }
  });
});
