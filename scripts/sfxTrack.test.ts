import { describe, expect, it } from "vitest";
import { enforceMinGap, padGraph, sfxFilterGraph } from "./sfxTrack.js";

describe("sfx timeline", () => {
  it("delays each cue to its own time in ms and mixes without normalising", () => {
    const g = sfxFilterGraph([{ file: "a.wav", timeSec: 0.2 }, { file: "b.wav", timeSec: 10.5 }], 39);
    expect(g.inputs).toEqual(["a.wav", "b.wav"]);
    expect(g.filter).toContain("adelay=200|200");
    expect(g.filter).toContain("adelay=10500|10500");
    expect(g.filter).toContain("normalize=0");
    expect(g.filter).toContain("atrim=0:39.000000");
  });
  it("clamps negative times to 0 and rejects an empty list", () => {
    expect(sfxFilterGraph([{ file: "a", timeSec: -2 }], 5).filter).toContain("adelay=0|0");
    expect(() => sfxFilterGraph([], 5)).toThrow();
  });
  it("pad graph has four notes and the requested duration", () => {
    const g = padGraph(39.01);
    expect(g.match(/sine=/g)?.length).toBe(4);
    expect(g).toContain("duration=39.010000");
  });
});

describe("sfx spacing", () => {
  it("drops a cue closer than the minimum gap to the previous kept cue", () => {
    const r = enforceMinGap([{ file: "a", timeSec: 5.44 }, { file: "b", timeSec: 6.61 }, { file: "c", timeSec: 7.1 }], 1500);
    expect(r.kept.map((c) => c.file)).toEqual(["a", "c"]);
    expect(r.dropped.map((c) => c.file)).toEqual(["b"]);
  });
});
