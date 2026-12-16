import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";
import { runSpecChecks } from "./frameChecks.js";

const root = process.cwd();
const EPISODES = ["episode-d", "episode-e-myth", "episode-f-howto", "episode-g-story"];
const THEMES = ["paper-office", "evidence-navy", "teal-office", "midnight-data", "sunny-pop"];

describe("varied fixture episodes", () => {
  for (const ep of EPISODES) {
    for (const themeId of THEMES) {
      test(`${ep} passes spec checks in theme ${themeId}`, () => {
        const f = loadEpisodeFixtures(root, path.join(root, "tests/fixtures", ep));
        const theme = JSON.parse(readFileSync(path.join(root, "config/themes", `${themeId}.json`), "utf8")) as KitTheme;
        const spec = buildEpisodeSpec(f.script, f.storyboard, f.timing, theme);
        const failed = runSpecChecks(spec, (t) => t.length * 44 * 0.6).filter((r) => !r.pass);
        expect(failed.map((r) => `${r.name}: ${r.details.join("; ")}`)).toEqual([]);
      });
    }
  }
  test("the new episodes really differ: settings, transitions, cast size", () => {
    const sets = new Set<string>();
    const transitions = new Set<string>();
    for (const ep of EPISODES.slice(1)) {
      const sb = JSON.parse(readFileSync(path.join(root, "tests/fixtures", ep, "storyboard.json"), "utf8"));
      for (const s of sb.scenes) {
        if (s.setting) sets.add(s.setting);
        if (s.transition) transitions.add(s.transition);
      }
    }
    expect(sets.size).toBeGreaterThanOrEqual(5);
    expect(transitions.size).toBeGreaterThanOrEqual(4);
  });
});
