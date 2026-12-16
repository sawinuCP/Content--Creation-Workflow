import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import paperOffice from "../../../../config/themes/paper-office.json";
import { buildEpisodeSpec } from "./episode.js";
import { loadEpisodeFixtures } from "./episodeLoad.js";
import { SceneFraming, framingGeometry } from "./frames.js";
import { organic, organicAmp } from "./noise.js";
import { CAPTION_BAND } from "./episodeLayout.js";
import type { KitTheme } from "./theme.js";

const theme = paperOffice as KitTheme;

function episodeSpec() {
  const { script, storyboard, timing } = loadEpisodeFixtures();
  return buildEpisodeSpec(script, storyboard, timing, theme);
}

describe("scene framing", () => {
  it("renders nothing for an unframed scene", () => {
    const spec = episodeSpec();
    expect(renderToStaticMarkup(<SceneFraming theme={theme} scene={spec.scenes[1]} localFrame={10} />)).toBe("");
  });

  it("draws a finite circle and bubble, deterministically", () => {
    const spec = episodeSpec();
    const circle = renderToStaticMarkup(<SceneFraming theme={theme} scene={spec.scenes[0]} localFrame={10} />);
    expect(circle).toContain('data-framing="circle"');
    expect(circle).not.toMatch(/NaN|undefined|Infinity/);
    const bubble = renderToStaticMarkup(<SceneFraming theme={theme} scene={spec.scenes[6]} localFrame={10} />);
    expect(bubble).toContain('data-framing="bubble"');
    expect(bubble).not.toMatch(/NaN|undefined|Infinity/);
    expect(renderToStaticMarkup(<SceneFraming theme={theme} scene={spec.scenes[0]} localFrame={10} />)).toBe(circle);
  });

  it("keeps geometry above the caption band and clear of the left/top margins", () => {
    const characterBox = { left: 594, right: 950, top: 413, bottom: 1044 };
    for (const box of [characterBox, undefined]) {
      const g = framingGeometry("circle", box);
      expect(g.cy - g.radius).toBeGreaterThan(40);
      expect(g.cy + g.radius).toBeLessThan(CAPTION_BAND.top);
      expect(g.cx - g.radius).toBeGreaterThan(20);
      expect(g.bubble.top + g.bubble.height).toBeLessThan(CAPTION_BAND.top);
      expect(g.bubble.left).toBeGreaterThan(20);
    }
  });
});

describe("organic noise", () => {
  it("is deterministic, bounded and frame-smooth", () => {
    expect(organic("a", 10)).toBe(organic("a", 10));
    for (const frame of [0, 1, 30, 300]) {
      const value = organic("a", frame);
      expect(Number.isFinite(value)).toBe(true);
      expect(Math.abs(value)).toBeLessThanOrEqual(1.0001);
      expect(organicAmp("a", frame, 6)).toBeCloseTo(value * 6, 6);
    }
    expect(organic("a", 0)).not.toBe(organic("a", 200));
    expect(organic("a", 0, 0.01, 0)).not.toBe(organic("a", 0, 0.01, 1));
    expect(organic("a", Number.NaN)).toBe(0);
  });
});
