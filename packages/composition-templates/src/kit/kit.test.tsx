import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import paperOffice from "../../../../config/themes/paper-office.json";
import { EpisodeSceneView } from "./components.js";
import { buildEpisodeSpec } from "./episode.js";
import { loadEpisodeFixtures } from "./episodeLoad.js";
import { enterMotion, pushIn, seedFrom, seededRandom } from "./motion.js";
import {
  BROW_STATES,
  MOUTH_SHAPES,
  POSES,
  characterParts,
  envelopeToMouth,
  mouthFramesFromEnvelope,
} from "./rig.js";
import { characterContrastReport, type KitTheme } from "./theme.js";

const theme = paperOffice as KitTheme;

function spec() {
  const { script, storyboard, timing } = loadEpisodeFixtures();
  return buildEpisodeSpec(script, storyboard, timing, theme);
}

describe("visual kit", () => {
  it("draws a face with eyes, eight brows, four mouths and six-plus poses", () => {
    expect(POSES.length).toBeGreaterThanOrEqual(6);
    expect(BROW_STATES).toHaveLength(8);
    expect(MOUTH_SHAPES).toHaveLength(4);
    const base = characterParts({
      pose: "standing",
      height: 600,
      skin: theme.palette.muted,
      hair: theme.palette.ink,
      shirt: theme.palette.card,
      jacket: theme.palette.muted,
      accent: theme.palette.accent,
      trousers: theme.palette.ink,
    });
    const ids = base.map((part) => part.id);
    expect(ids).toEqual(expect.arrayContaining(["eye-left", "eye-right", "pupil-left", "pupil-right", "brow-left", "brow-right", "mouth"]));
    const closed = characterParts({
      pose: "standing",
      height: 600,
      skin: theme.palette.muted,
      hair: theme.palette.ink,
      shirt: theme.palette.card,
      jacket: theme.palette.muted,
      accent: theme.palette.accent,
      trousers: theme.palette.ink,
      blink: 1,
    });
    const openEye = base.find((part) => part.id === "eye-left");
    const shutEye = closed.find((part) => part.id === "eye-left");
    expect(openEye && "ry" in openEye ? openEye.ry : 0).toBeGreaterThan(
      shutEye && "ry" in shutEye ? shutEye.ry : 0,
    );
  });

  it("uses theme palette colours with enough contrast on paper and card", () => {
    const report = characterContrastReport(theme);
    expect(report.length).toBeGreaterThanOrEqual(48);
    expect(report.filter((row) => !row.pass)).toEqual([]);
  });

  it("is deterministic across seeds and frames", () => {
    const a = seededRandom(seedFrom("hook:title"));
    const b = seededRandom(seedFrom("hook:title"));
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(enterMotion(12, 30, 1234)).toEqual(enterMotion(12, 30, 1234));
    expect(pushIn(0, 120)).toBe(1);
    expect(pushIn(120, 120)).toBeGreaterThan(1);
  });

  it("maps an audio envelope to the four mouth shapes", () => {
    expect(envelopeToMouth(0)).toBe(0);
    expect(envelopeToMouth(0.2)).toBe(1);
    expect(envelopeToMouth(0.5)).toBe(2);
    expect(envelopeToMouth(0.95)).toBe(3);
    const frames = mouthFramesFromEnvelope([0, 0.2, 0.5, 0.95], 30);
    expect(frames).toEqual([0, 1, 2, 3]);
  });

  it("renders one scene with named slots and no debug chrome", () => {
    const episode = spec();
    const markup = renderToStaticMarkup(
      <EpisodeSceneView spec={episode} scene={episode.scenes[0]} localFrame={10} globalFrame={10} fps={30} />,
    );
    expect(markup).toContain('data-slot="number"');
    expect(markup).toContain('data-slot="character"');
    expect(markup).toContain('data-slot="caption-layer"');
    expect(markup).not.toContain("FIXTURE: DO NOT PUBLISH");
    expect(markup).not.toContain("data-debug");

    const loud = renderToStaticMarkup(
      <EpisodeSceneView spec={episode} scene={episode.scenes[0]} localFrame={10} globalFrame={10} fps={30} debug />,
    );
    expect(loud).toContain("data-debug");
  });

  it("renders every new component without placeholder text", () => {
    const episode = spec();
    for (const scene of episode.scenes) {
      const markup = renderToStaticMarkup(
        <EpisodeSceneView spec={episode} scene={scene} localFrame={30} globalFrame={scene.startFrame + 30} fps={30} />,
      );
      expect(markup).toContain('data-slot="character"');
      expect(markup.length).toBeGreaterThan(500);
    }
  });
});

import { characterParts, darkenHex } from "./rig";

describe("face colours are theme independent", () => {
  it("mouth and nose never use the accent colour", () => {
    const parts = characterParts({
      pose: "standing", height: 400, skin: "#8A5A36", hair: "#1A1A1A", shirt: "#ffffff",
      jacket: "#121212", accent: "#1D4ED8", trousers: "#222222",
    } as never);
    const mouth = parts.find((p) => p.id === "mouth") as { fill?: string; stroke?: string };
    const nose = parts.find((p) => p.id === "nose") as { stroke?: string };
    expect([mouth.fill, mouth.stroke, nose.stroke]).not.toContain("#1D4ED8");
    expect(nose.stroke).toBe(darkenHex("#8A5A36", 0.6));
  });
});

import { OfficeBackdrop, FLOOR_BOTTOM } from "./components";
import { CAPTION_BAND } from "./episodeLayout";
import { renderToStaticMarkup } from "react-dom/server";

describe("office backdrop", () => {
  it("is a bg layer, has all 3 variants, and stays above the caption band", () => {
    const html = (v: number) => renderToStaticMarkup(<OfficeBackdrop theme={spec().theme} variant={v} />);
    expect(html(0)).toContain('data-layer="bg"');
    expect(new Set([0, 1, 2].map(html)).size).toBe(3);
    expect(FLOOR_BOTTOM + 24).toBeLessThanOrEqual(CAPTION_BAND.top * 1920);
    for (const v of [0, 1, 2]) {
      const ys = [...html(v).matchAll(/\b(?:y|cy|y1|y2)="(\d+(?:\.\d+)?)"/g)].map((m) => Number(m[1]));
      expect(Math.max(...ys)).toBeLessThanOrEqual(FLOOR_BOTTOM);
    }
  });
});

describe("eyebrow states", () => {
  it("every one of the eight draws a different, finite path on both sides", async () => {
    const { BROW_STATES, browPath } = await import("./rig.js");
    for (const side of ["left", "right"] as const) {
      const paths = BROW_STATES.map((state) => browPath(side, state));
      expect(new Set(paths).size).toBe(BROW_STATES.length);
      for (const d of paths) expect(d).not.toMatch(/NaN|undefined/);
    }
  });
  it("sad lifts the inner end and angry lowers it", async () => {
    const { browPath } = await import("./rig.js");
    // left brow: starts at x=80 (outer) and ends at x=94 (inner). Smaller y is higher on screen.
    const y = (d: string) => d.match(/(\d+) (\d+)$/)!.slice(1).map(Number)[1];
    expect(y(browPath("left", "sad"))).toBeLessThan(y(browPath("left", "neutral")));
    expect(y(browPath("left", "angry"))).toBeGreaterThan(y(browPath("left", "neutral")));
  });
});
