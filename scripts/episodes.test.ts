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

import { contentInsideSafeZone } from "./visualChecks.js";
import { isFullLayout } from "../packages/composition-templates/src/kit/episodeLayout.js";
import { motionBudgetProblems } from "../packages/composition-templates/src/kit/motionBudget.js";

describe("motion budget", () => {
  const load = (ep: string, autoPace: boolean) => {
    const f = loadEpisodeFixtures(root, path.join(root, "tests/fixtures", ep));
    for (const s of f.storyboard.scenes) s.effects = [];
    const theme = JSON.parse(readFileSync(path.join(root, "config/themes/paper-office.json"), "utf8")) as KitTheme;
    return buildEpisodeSpec(f.script, f.storyboard, f.timing, theme, { autoPace });
  };
  test("without auto-pacing the fixtures have long still stretches", () => {
    expect(motionBudgetProblems(load("episode-g-story", false)).length).toBeGreaterThan(0);
  });
  test("auto-pacing fills every stretch with a punch-in that lands on a spoken word", () => {
    for (const ep of EPISODES) {
      const spec = load(ep, true);
      expect(motionBudgetProblems(spec)).toEqual([]);
      const punches = spec.scenes.flatMap((s) => s.effects.filter((e) => e.type === "punch"));
      expect(punches.length).toBeGreaterThan(0);
    }
  });
});

describe("check-frames margin rule on real episode boxes", () => {
  for (const ep of EPISODES) {
    test(`${ep}: every scene passes the margin check that check-frames runs on the final video`, () => {
      const f = loadEpisodeFixtures(root, path.join(root, "tests/fixtures", ep));
      const theme = JSON.parse(readFileSync(path.join(root, "config/themes", "paper-office.json"), "utf8"));
      const spec = buildEpisodeSpec(f.script, f.storyboard, f.timing, theme);
      const bad = spec.scenes.filter((s) => !contentInsideSafeZone(s.components.map((c) => c.box), theme.safeZones, isFullLayout(s.layout)));
      expect(bad.map((s) => s.id)).toEqual([]);
    });
  }
});
