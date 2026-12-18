import { describe, expect, it } from "vitest";
import { planMockIdea, topicFamily } from "./mockIdea.js";
import { validateScript, validateStoryboard } from "../packages/composition-templates/src/kit/episode.js";
import { buildNarrationInput } from "./narrationInput.js";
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
      expect(storyboard.scenes[3].components[0].type).toBe("ComparisonStage");
      expect(script.fixture).toBe(true);
      expect(claims.fixture).toBe(true);
      ids.add(script.episodeId);
    }
    expect(ids.size).toBe(30);
    expect(ideas.map(topicFamily)).toContain("general");
    expect(ideas.map(topicFamily)).toContain("layoffs");
    expect(ideas.map(topicFamily)).toContain("ai");
  });
});
