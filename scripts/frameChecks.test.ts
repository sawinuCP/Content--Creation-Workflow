import { describe, expect, it } from "vitest";
import paperOffice from "../config/themes/paper-office.json";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { buildCaptionPages, type CaptionPage } from "../packages/composition-templates/src/kit/captionPages.js";
import { captionPagesCheck, captionStabilityCheck, castCheck, layoutCheck, runSpecChecks } from "./frameChecks.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";

const measure = (text: string) => text.length * 44 * 0.6;
function spec() {
  const f = loadEpisodeFixtures(process.cwd());
  return buildEpisodeSpec(f.script, f.storyboard, f.timing, paperOffice as unknown as KitTheme);
}

describe("frame checks on the real episode", () => {
  it("all pass", () => {
    for (const r of runSpecChecks(spec(), measure)) expect(r, `${r.name}: ${r.details.join("; ")}`).toMatchObject({ pass: true });
  });
});

describe("frame checks fail on bad input", () => {
  it("layout: a component inside the caption band", () => {
    const s = spec();
    s.scenes[1].components[0].box = { left: 100, right: 900, top: 1250, bottom: 1400 };
    expect(layoutCheck(s).pass).toBe(false);
  });
  it("cast: five people", () => {
    const ids = ["a", "b", "c", "d", "e"];
    expect(castCheck([ids, ids], ids).pass).toBe(false);
  });
  it("cast: three people is fine, and none is fine", () => {
    expect(castCheck([["a", "b"], ["b", "c"], ["a", "c"]], ["a", "b", "c"]).pass).toBe(true);
    expect(castCheck([[], []], []).pass).toBe(true);
  });
  it("cast: a person in one scene only", () => {
    expect(castCheck([["a"], ["a"], ["b"]], ["a", "b"]).pass).toBe(false);
  });
  it("cast: a person not in the cast", () => {
    expect(castCheck([["a", "x"], ["a", "x"]], ["a", "b"]).pass).toBe(false);
  });
  it("caption pages: 9 words and 2 words", () => {
    const base = buildCaptionPages(spec().words, measure)[0];
    const mk = (n: number): CaptionPage => ({ ...base, words: Array.from({ length: n }, () => base.words[0]) });
    expect(captionPagesCheck([mk(9)]).pass).toBe(false);
    expect(captionPagesCheck([mk(2)]).pass).toBe(false);
    expect(captionPagesCheck([mk(5)]).pass).toBe(true);
  });
  it("caption pages: hyphen line end", () => {
    const base = buildCaptionPages(spec().words, measure)[0];
    const bad = { ...base, words: base.words.map((w, i) => (i === 0 ? { ...w, text: "over-" } : w)) };
    expect(captionPagesCheck([bad]).pass).toBe(false);
  });
  it("caption stability: a long silent gap in the band fails", () => {
    const s = spec();
    const pages = buildCaptionPages(s.words, measure);
    const gappy = [pages[0], { ...pages[1], startSec: pages[1].startSec + 3, endSec: pages[1].endSec + 3 }];
    expect(captionStabilityCheck(gappy, s.durationFrames, s.fps).pass).toBe(false);
  });
});
